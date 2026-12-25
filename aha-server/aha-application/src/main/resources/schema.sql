-- 保存一次研究的完整输入及输出，读取旧报告不依赖当前行情。
CREATE TABLE IF NOT EXISTS backtest_report (
    id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY COMMENT '报告 UUID',
    created_at TIMESTAMP(3) NOT NULL COMMENT '计算完成时间',
    summary JSON NOT NULL COMMENT '列表摘要',
    payload JSON NOT NULL COMMENT '日线、规则、引擎版本、成交记录、资产曲线及摘要',
    INDEX idx_report_time (created_at, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='单标的回测快照';
