package aha.stock.market;

import java.io.IOException;
import java.util.List;
import java.util.Map;
import org.springframework.core.io.ClassPathResource;
import org.springframework.web.bind.annotation.*;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.MediaType;

@RestController
@RequestMapping("/api/market")
public class MarketController {
    record Instrument(String symbol, String name) {}
    private static final List<Instrument> SAMPLES = List.of(
        new Instrument("600519", "贵州茅台"), new Instrument("300750", "宁德时代"),
        new Instrument("600036", "招商银行"), new Instrument("002594", "比亚迪"),
        new Instrument("601318", "中国平安"), new Instrument("000858", "五粮液")
    );

    @GetMapping
    public Map<String, Object> catalog() {
        return Map.of("items", SAMPLES, "source", "合成样例");
    }

    @GetMapping(value="/{symbol}", produces=MediaType.APPLICATION_JSON_VALUE)
    public byte[] bars(@PathVariable String symbol) throws IOException {
        if (SAMPLES.stream().noneMatch(item -> item.symbol().equals(symbol))) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        }
        return new ClassPathResource("samples/" + symbol + ".json").getContentAsByteArray();
    }
}
