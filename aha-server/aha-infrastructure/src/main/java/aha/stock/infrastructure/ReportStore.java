package aha.stock.infrastructure;

import com.fasterxml.jackson.databind.JsonNode;
import java.io.IOException;
import java.util.List;
import java.util.UUID;

public interface ReportStore {
    void save(UUID id, JsonNode report) throws IOException;
    List<JsonNode> recent() throws IOException;
    JsonNode find(UUID id) throws IOException;
}
