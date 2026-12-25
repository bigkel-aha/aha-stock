package aha.stock.common;

import java.time.LocalDate;
import java.math.BigDecimal;
import java.util.List;

public record ResearchRequest(String symbol, String name, String source, List<Bar> bars, Rules rules) {
    public record Bar(LocalDate time, BigDecimal open, BigDecimal high, BigDecimal low,
                      BigDecimal close, long volume, boolean buyable, boolean sellable) {}
    public record Rules(int window, double rangePct, double volumeRatio, int hold,
                        int capital, double feeBps, double slipBps) {}
}
