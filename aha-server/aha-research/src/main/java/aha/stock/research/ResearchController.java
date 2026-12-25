package aha.stock.research;

import aha.stock.common.ResearchRequest;
import aha.stock.infrastructure.MysqlReports;
import com.fasterxml.jackson.databind.*;
import com.fasterxml.jackson.databind.node.ObjectNode;
import java.io.IOException;
import java.time.Instant;
import java.util.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DataAccessException;
import org.springframework.http.*;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.client.*;

@RestController
@RequestMapping("/api/reports")
public class ResearchController {
    private final RestClient quant;
    private final MysqlReports store;
    private final ObjectMapper mapper;

    public ResearchController(@Value("${stock.quant-url}") String baseUrl, MysqlReports store, ObjectMapper mapper) {
        var factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(2000);
        factory.setReadTimeout(20000);
        quant = RestClient.builder().baseUrl(baseUrl).requestFactory(factory).build();
        this.store = store;
        this.mapper = mapper;
    }

    @PostMapping(consumes=MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<?> run(@RequestBody ResearchRequest input) throws IOException {
        if (input.bars() == null || input.rules() == null || input.bars().size() > 10000 ||
                input.bars().size() <= input.rules().window()) {
            return ResponseEntity.badRequest().body(Map.of("message","数据不足或超过 10000 行，请调整观察期或导入范围"));
        }
        // 复用 Spring Boot 的日期格式，保证发给 Python 的日线和报告快照完全相同。
        JsonNode snapshot = mapper.valueToTree(input);
        JsonNode result = calculate(snapshot);
        UUID id = UUID.randomUUID();
        ObjectNode report = mapper.createObjectNode();
        report.putObject("summary").put("id", id.toString()).put("created", Instant.now().toString())
                .put("symbol", input.symbol()).put("name", input.name()).put("source", input.source())
                .put("net", result.get("net").asDouble());
        report.set("input", snapshot);
        report.set("result", result);
        store.save(id, report);
        return ResponseEntity.ok(report);
    }

    // 复算使用原始快照，不读取当前行情，也不覆盖原有报告。
    @PostMapping("/{id}/verify")
    public ResponseEntity<?> verify(@PathVariable UUID id) throws IOException {
        JsonNode report = store.find(id);
        if (report == null) return ResponseEntity.notFound().build();
        JsonNode original = report.required("result");
        JsonNode latest = calculate(report.required("input"));
        String version = original.path("version").asText();
        if (version.isBlank() || !version.equals(latest.path("version").asText())) {
            return ResponseEntity.status(409).body(Map.of("message", "计算引擎版本已变化，无法按原版本核对"));
        }
        // MySQL 的 JSON 读取可能将 10.0 返回为 10，数值相等时视为一致。
        Comparator<JsonNode> comparator = (a, b) -> a.isNumber() && b.isNumber()
                ? a.decimalValue().compareTo(b.decimalValue()) : (a.equals(b) ? 0 : 1);
        List<String> differences = new ArrayList<>();
        for (String field : List.of("orders", "equity", "net", "drawdown", "closed", "winRate")) {
            if (!original.has(field) || !original.path(field).equals(comparator, latest.path(field))) {
                differences.add(field);
            }
        }
        return ResponseEntity.ok(Map.of("version", version, "differences", differences));
    }

    private JsonNode calculate(JsonNode snapshot) {
        JsonNode result = quant.post().uri("/backtest").contentType(MediaType.APPLICATION_JSON)
                .body(snapshot).retrieve().body(JsonNode.class);
        if (result == null || !result.has("net")) throw new RestClientException("Missing quant result");
        return result;
    }

    @ExceptionHandler(RestClientException.class)
    public ResponseEntity<?> quantError(RestClientException ex) {
        if (ex instanceof HttpClientErrorException) {
            return ResponseEntity.badRequest().body(Map.of("message", "请检查价格、成交量、日期顺序及策略参数范围"));
        }
        return ResponseEntity.status(503).body(Map.of("message", "量化服务暂不可用，请检查 FastAPI 进程后重试"));
    }

    @ExceptionHandler({DataAccessException.class, IOException.class})
    public ResponseEntity<?> storageError() {
        return ResponseEntity.status(503).body(Map.of("message", "报告存储暂不可用，请检查数据库连接后重试"));
    }

    @GetMapping
    public List<JsonNode> recent() throws IOException {
        return store.recent();
    }

    @GetMapping("/{id}")
    public ResponseEntity<JsonNode> read(@PathVariable UUID id) throws IOException {
        return ResponseEntity.ofNullable(store.find(id));
    }
}
