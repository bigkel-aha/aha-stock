package aha.stock.infrastructure.persistence;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import org.mybatis.spring.annotation.MapperScan;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;

// 只扫描继承 BaseMapper 的接口，避免把 ReportStore 等普通接口注册为数据库代理。
@Configuration
@Profile({"dev", "product"})
@MapperScan(basePackages = "aha.stock", markerInterface = BaseMapper.class)
public class MybatisPlusConfiguration {
}
