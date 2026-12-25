package aha.stock.infrastructure;

import com.fasterxml.jackson.databind.*;
import java.io.IOException;
import java.time.Duration;
import java.time.Instant;
import java.sql.Timestamp;
import java.util.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Profile;
import org.springframework.dao.DataAccessException;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
@Profile({"dev", "product"})
public class MysqlReports implements ReportStore {
    private final JdbcTemplate db;
    private final StringRedisTemplate cache;
    private final ObjectMapper mapper;
    private final String prefix;

    public MysqlReports(JdbcTemplate db, StringRedisTemplate cache, ObjectMapper mapper,
                        @Value("${stock.report-key-prefix}") String prefix) {
        this.db = db;
        this.cache = cache;
        this.mapper = mapper;
        this.prefix = prefix;
    }

    public void save(UUID id, JsonNode report) {
        JsonNode summary = report.required("summary");
        Timestamp created = Timestamp.from(Instant.parse(summary.required("created").asText()));
        db.update("INSERT INTO backtest_report(id, created_at, summary, payload) VALUES (?, ?, ?, ?)",
                id.toString(), created, summary.toString(), report.toString());
    }

    public List<JsonNode> recent() throws IOException {
        var rows = db.queryForList("SELECT summary FROM backtest_report ORDER BY created_at DESC, id DESC LIMIT 30", String.class);
        List<JsonNode> summaries = new ArrayList<>();
        for (String json : rows) summaries.add(mapper.readTree(json));
        return summaries;
    }

    public JsonNode find(UUID id) throws IOException {
        String key = prefix + id;
        try {
            String json = cache.opsForValue().get(key);
            if (json != null) {
                JsonNode report = mapper.readTree(json);
                if (id.toString().equals(report.at("/summary/id").asText())
                        && report.at("/input/bars").isArray() && report.at("/result/orders").isArray()
                        && report.at("/result/equity").isArray()) {
                    return report;
                }
            }
        } catch (IOException ignored) {
            // 无效 JSON 按未命中处理，用数据库中的正确版本修复缓存。
        } catch (DataAccessException ignored) {
            // Redis 连接失败时跳过本次回填，避免用户等待第二次超时。
            return load(id, key, false);
        }
        return load(id, key, true);
    }

    private JsonNode load(UUID id, String key, boolean refill) throws IOException {
        var rows = db.queryForList("SELECT payload FROM backtest_report WHERE id=?", String.class, id.toString());
        if (rows.isEmpty()) return null;
        if (!refill) return mapper.readTree(rows.get(0));
        try {
            cache.opsForValue().set(key, rows.get(0), Duration.ofMinutes(15));
        } catch (DataAccessException ignored) {
            // 缓存写入不影响已完成的报告。
        }
        return mapper.readTree(rows.get(0));
    }
}
