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
    void onlyDevelopmentAndOfflineProfilesReadWebFilesFromDisk() {
        assertEquals("dev", config("application.yml").getProperty("spring.profiles.default"));
        for (String name : List.of("dev", "local")) {
            Properties props = config("application-" + name + ".yml");
            assertTrue(props.containsValue("file:./aha-web/dist/"));
            assertTrue(props.containsValue("file:../../aha-web/dist/"));
            assertTrue(props.containsValue("classpath:/static/"));
        }
        for (String file : List.of("application.yml", "application-product.yml")) {
            Properties props = config(file);
            assertFalse(props.containsKey("spring.config.import"));
            assertFalse(props.stringPropertyNames().stream()
                    .anyMatch(k -> k.startsWith("spring.web.resources.static-locations")));
        }
    }

    private static Properties config(String file) {
        var yaml = new YamlPropertiesFactoryBean();
        yaml.setResources(new ClassPathResource(file));
        return yaml.getObject();
    }
}
