package aha.stock;

import aha.stock.common.ResearchRequest;
import aha.stock.infrastructure.MysqlReports;
import aha.stock.research.ResearchController;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.ValueOperations;
import org.springframework.http.converter.json.Jackson2ObjectMapperBuilder;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.client.RestClientException;

import java.net.InetSocketAddress;
import java.sql.Timestamp;
import java.time.Duration;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicReference;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class ReportFlowTest {
    @Test
    void isoDatesAndRestoredSnapshot() throws Exception {
        ObjectMapper mapper = new Jackson2ObjectMapperBuilder()
                .featuresToDisable(com.fasterxml.jackson.databind.SerializationFeature.WRITE_DATES_AS_TIMESTAMPS)
                .build();
        var sample = getClass().getResourceAsStream("/samples/600519.json");
        var bars = mapper.readValue(sample, ResearchRequest.Bar[].class);
        var input = new ResearchRequest("600519", "贵州茅台", "合成样例", List.of(bars),
                new ResearchRequest.Rules(20, 10, 2, 10, 500000, 5, 2));
        var sent = new AtomicReference<JsonNode>();
        var calculation = new AtomicReference<>("""
                {"version":"breakout-1","net":1,"drawdown":0,"closed":0,"winRate":null,"orders":[],"equity":[{"value":10500.0}]}
                """);
        var server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/backtest", exchange -> {
            sent.set(mapper.readTree(exchange.getRequestBody()));
            byte[] body = calculation.get().getBytes(java.nio.charset.StandardCharsets.UTF_8);
            exchange.getResponseHeaders().set("Content-Type", "application/json");
            exchange.sendResponseHeaders(200, body.length);
            exchange.getResponseBody().write(body);
            exchange.close();
        });
        var db = mock(JdbcTemplate.class);
        var cache = mock(StringRedisTemplate.class);
        ValueOperations<String, String> values = mock();
        when(cache.opsForValue()).thenReturn(values);
        var reports = new MysqlReports(db, cache, mapper, "test:");
        server.start();
        String url = "http://127.0.0.1:" + server.getAddress().getPort();
        var controller = new ResearchController(url, reports, mapper);
        try {
            assertTrue(controller.run(input).getStatusCode().is2xxSuccessful());
            assertEquals("2025-12-31", sent.get().at("/bars/269/time").textValue());
            var summary = ArgumentCaptor.forClass(String.class);
            var payload = ArgumentCaptor.forClass(String.class);
            verify(db).update(startsWith("INSERT INTO backtest_report"), anyString(), any(Timestamp.class),
                    summary.capture(), payload.capture());
            when(db.queryForList(startsWith("SELECT summary"), eq(String.class))).thenReturn(List.of(summary.getValue()));
            var id = UUID.fromString(controller.recent().get(0).required("id").asText());
            when(db.queryForList(startsWith("SELECT payload"), eq(String.class), eq(id.toString())))
                    .thenReturn(List.of(payload.getValue()));
            assertEquals(sent.get(), reports.find(id).get("input"));
            verify(values).set("test:" + id, payload.getValue(), Duration.ofMinutes(15));
            when(values.get("test:" + id)).thenReturn(payload.getValue());
            calculation.set(calculation.get().replace("10500.0", "10500"));
            JsonNode match = mapper.valueToTree(controller.verify(id).getBody());
            assertTrue(match.required("differences").isEmpty());
            calculation.set(calculation.get().replace("10500", "10300"));
            JsonNode mismatch = mapper.valueToTree(controller.verify(id).getBody());
            assertEquals("equity", mismatch.at("/differences/0").asText());
            calculation.set(calculation.get().replace("breakout-1", "breakout-2"));
            assertEquals(409, controller.verify(id).getStatusCode().value());
            assertEquals(404, controller.verify(UUID.randomUUID()).getStatusCode().value());
            assertEquals(10500, reports.find(id).at("/result/equity/0/value").asInt());
            verify(db).queryForList(startsWith("SELECT payload"), eq(String.class), eq(id.toString()));
        } finally {
            server.stop(0);
        }
        var failure = assertThrows(RestClientException.class, () -> controller.run(input));
        assertEquals(503, controller.quantError(failure).getStatusCode().value());
        assertEquals(1, controller.recent().size());
    }
}
