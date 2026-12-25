package aha.stock.infrastructure.persistence;

import org.mybatis.spring.annotation.MapperScan;
import org.springframework.context.annotation.Configuration;

@Configuration
@MapperScan("aha.stock")
public class MybatisPlusConfiguration {
}
