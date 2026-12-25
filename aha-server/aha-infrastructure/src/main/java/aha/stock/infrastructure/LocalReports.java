package aha.stock.infrastructure;

import com.fasterxml.jackson.databind.*;
import java.io.IOException;
import java.nio.file.*;
import java.util.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Repository;

@Repository
@Profile("local")
public class LocalReports implements ReportStore {
    private final Path root;
    private final ObjectMapper mapper;

    public LocalReports(@Value("${stock.reports}") String root, ObjectMapper mapper) throws IOException {
        this.root = Files.createDirectories(Path.of(root));
        this.mapper = mapper;
    }

    public void save(UUID id, JsonNode report) throws IOException {
        Path temp = Files.createTempFile(root, "saving-", ".tmp");
        try {
            mapper.writeValue(temp.toFile(), report);
            Files.move(temp, root.resolve(id + ".json"), StandardCopyOption.ATOMIC_MOVE);
        } finally {
            Files.deleteIfExists(temp);
        }
    }

    public List<JsonNode> recent() throws IOException {
        List<JsonNode> summaries = new ArrayList<>();
        try (var files = Files.list(root)) {
            for (Path file : files.filter(p -> p.toString().endsWith(".json"))
                    .sorted(Comparator.comparingLong((Path p) -> p.toFile().lastModified()).reversed())
                    .limit(30).toList()) {
                summaries.add(mapper.readTree(file.toFile()).get("summary"));
            }
        }
        return summaries;
    }

    public JsonNode find(UUID id) throws IOException {
        Path file = root.resolve(id + ".json");
        return Files.exists(file) ? mapper.readTree(file.toFile()) : null;
    }
}
