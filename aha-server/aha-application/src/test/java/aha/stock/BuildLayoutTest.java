package aha.stock;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.config.YamlPropertiesFactoryBean;
import org.springframework.core.io.ClassPathResource;

import javax.xml.parsers.DocumentBuilderFactory;
import javax.xml.xpath.XPathFactory;
import java.nio.file.Path;
import java.util.List;
import java.util.Properties;

import static org.junit.jupiter.api.Assertions.*;

class BuildLayoutTest {
    @Test
    void webOutputIsCopiedOnlyDuringPackaging() throws Exception {
        Path pom = Path.of("pom.xml");
        if (Path.of("aha-server/aha-application/pom.xml").toFile().isFile()) {
            pom = Path.of("aha-server/aha-application/pom.xml");
        }
        var doc = DocumentBuilderFactory.newDefaultInstance().newDocumentBuilder().parse(pom.toFile());
        var xpath = XPathFactory.newInstance().newXPath();
        assertEquals("0", xpath.evaluate("count(/project/build/resources/resource[contains(directory,'aha-web')])", doc),
                "不能把前端目录设为 Java 资源根，否则 IDEA 会把 dist 标为 aha-application 的一部分");
        String copy = "/project/build/plugins/plugin[artifactId='maven-resources-plugin']"
                + "/executions/execution[id='package-web-assets']";
        assertEquals("prepare-package", xpath.evaluate(copy + "/phase", doc));
        assertEquals("copy-resources", xpath.evaluate(copy + "/goals/goal", doc));
        assertEquals("${project.basedir}/../../aha-web/dist",
                xpath.evaluate(copy + "/configuration/resources/resource/directory", doc));
        assertEquals("${project.build.outputDirectory}/static",
                xpath.evaluate(copy + "/configuration/outputDirectory", doc));
    }

    @Test
    void onlyDevelopmentReadsWebFilesFromDisk() {
        assertEquals("dev", config("application.yml").getProperty("spring.profiles.default"));
        Properties dev = config("application-dev.yml");
        assertFalse(dev.containsKey("spring.config.import"));
        assertTrue(dev.containsValue("file:./aha-web/dist/"));
        assertTrue(dev.containsValue("file:../../aha-web/dist/"));
        assertTrue(dev.containsValue("classpath:/static/"));
        for (String file : List.of("application.yml", "application-product.yml")) {
            Properties props = config(file);
            assertFalse(props.containsKey("spring.config.import"));
            assertFalse(props.stringPropertyNames().stream()
                    .anyMatch(k -> k.startsWith("spring.web.resources.static-locations")));
        }
    }

    @Test
    void developmentHasDefaultsAndProductionUsesDeploymentSettings() {
        Properties dev = config("application-dev.yml");
        Properties product = config("application-product.yml");
        var variables = java.util.Map.of(
                "spring.datasource.url", "MYSQL_URL",
                "spring.datasource.username", "MYSQL_USER",
                "spring.datasource.password", "MYSQL_PASSWORD",
                "spring.data.redis.host", "REDIS_HOST",
                "spring.data.redis.port", "REDIS_PORT",
                "spring.data.redis.password", "REDIS_PASSWORD");
        variables.forEach((key, name) -> {
            String prefix = "${" + name + ":";
            String value = dev.getProperty(key, "");
            assertTrue(value.startsWith(prefix) && value.endsWith("}") && value.length() > prefix.length() + 1, key);
        });
        assertTrue(dev.getProperty("spring.datasource.url").contains("/aha_stock?"));
        assertFalse(dev.containsKey("spring.data.redis.username"));
        assertEquals("${MYSQL_URL}", product.getProperty("spring.datasource.url"));
        assertEquals("${MYSQL_USER:}", product.getProperty("spring.datasource.username"));
        assertEquals("${MYSQL_PASSWORD:}", product.getProperty("spring.datasource.password"));
        assertEquals("${REDIS_HOST}", product.getProperty("spring.data.redis.host"));
        assertEquals("${REDIS_PORT:6379}", product.getProperty("spring.data.redis.port"));
        assertEquals("${REDIS_USER:}", product.getProperty("spring.data.redis.username"));
        assertEquals("${REDIS_PASSWORD:}", product.getProperty("spring.data.redis.password"));
        assertNotEquals(dev.getProperty("stock.report-key-prefix"), product.getProperty("stock.report-key-prefix"));
    }

    private static Properties config(String file) {
        var yaml = new YamlPropertiesFactoryBean();
        yaml.setResources(new ClassPathResource(file));
        return yaml.getObject();
    }
}
