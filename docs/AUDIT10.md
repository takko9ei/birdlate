# BirdLate 0.10 核验记录

## 证据与授权

依据美国内政部 Fish and Wildlife Service，50 CFR §10.13，GovInfo 年版 [2025-10-01](https://www.govinfo.gov/content/pkg/CFR-2025-title50-vol1/xml/CFR-2025-title50-vol1-sec10-13.xml) 和 [2018-10-01](https://www.govinfo.gov/content/pkg/CFR-2018-title50-vol1/xml/CFR-2018-title50-vol1-sec10-13.xml)。联邦法规文本适用 17 USC §105，本项目仅摘取名称事实及定位，未复制第三方图鉴。2025 年版第 (c) 款说明分类参考资料更新到 2021 年，年版日期不能当作生物分类版号。两年版均未安装为查询名录。与应用构建独立，底层科学文献可能相关。

```sh
mkdir -p /tmp/birdlate-cfr
for y in 2018 2025
do
  curl -fsSL "https://www.govinfo.gov/content/pkg/CFR-${y}-title50-vol1/xml/CFR-${y}-title50-vol1-sec10-13.xml" -o "/tmp/birdlate-cfr/cfr${y}.xml"
done
python tools/data/cfr.py /tmp/birdlate-cfr --check
npm run e2e -- tests/cfr.spec.ts --project chromium --project webkit
```

两个原件的 SHA-256 锁在 tools/data/cfr.py。省略 --check 可重新提取 tests/fixtures/cfr.tsv。2025 两表 XML 的 ROW 从 1 开始计数，含标题行，T1 是字母顺序，T2 是分类顺序。只保留两表英文和拉丁文完全配对的行，压平排版空白，移除末句点。2018 年 EXTRACT/P 同样从 1 起算，保留学名后逗号和英文尾文结构，得到 1,015 对。P_same_en 为同英文异学名的旧行号，P_same_la 为同学名异英文的旧行号。短横线表示没有发现该类冲突，不证明范围相同。

## 测试边界

每一行以 en 为输入，预期仅在本表精确唯一且英文原文、学名与 en、la 一致时记一次吻合。使用离线页面的批量入口，分 600 和 505 行，禁用剪贴板后读取真实 TSV 回退框。两套名录分别保留差异附件 differences.tsv，按名录、T1、预期英文及学名、实得英文及学名、状态排列。英文拼法、属名变动和拆并都可能引起差异，未据此改动任何正式名称。

共 1,105 对，两表均吻合 874 对，AviList 单独吻合 11 对，IOC 单独吻合 18 对，两者均未吻合 202 对。固化吻合行号序列的摘要，防止一个新增命中掩盖另一个退化。合计 903 对中，116 对存在同英文异学名旧记录，16 对存在同学名异英文旧记录。属名变更或拼写差异也会计入冲突，不能解读成 132 起分类事件。

只在两个旧名称分别出现在 2025 两条记录、且能用旧段落交叉验证时，列为历史标签冲突。以下均从 AviList 输入英文，严格模式查向 IOC，期望只展示输入记录，目标待核，无可复制的确定译名。范围未知，无已审候选，不能用法规记录推导目标物种。

|2018 P|2025 T1|输入|2018 学名|2025 学名|
|---|---|---|---|---|
|831|595、606|Herald Petrel|Pterodroma arminjoniana|Pterodroma heraldica|
|1012|642、637|Snowy Plover|Charadrius alexandrinus|Charadrius nivosus|
|1512|925、929|Dusky Thrush|Turdus naumanni|Turdus eunomus|

Snowy Plover 两个已装名录均用 Anarhynchus nivosus，不能计入 CFR 名称对吻合。以上三条是防误判场景，仅检验未审时禁止确定输出。没有加载 2018 版作历史翻译，也未证明三个跨表关系实际不等价。五个原有事件与两项等范围互译见 [SCOPE.md](SCOPE.md)，本轮不扩边。

## 离线恢复

初始坏块导致安装拒绝，立即撤销拦截并刷新。0.9 原逻辑 WebKit 双并发 6 次通过。中间版本改为等 activated 再发自检，双并发 6 次有 1 次失败。失败快照同时显示 dual-2 完整校验通过、缓存 8 项、controller 与 registration.active 都在 activating，60 秒内没有就绪。说明页面不能只等状态事件。不能据此认定 0.9 那次丢了哪一条消息，也不能仅凭缓存数量宣告离线可用。

0.10 在页面显示、控制器变化、转回前台或包校验后发起新一轮自检。无控制器时等待接管，12 秒后明确失败。当前控制器必须应答且核对本构建入口与 Workbox 预缓存清单，每次 4 秒无回复仅重发一次，旧通道关闭。未核对、缺资源、版本变化、未收到回复均不报离线就绪。可在数据包面板重试应用自检。自检不改包指针或用户库，缓存内容仍按 Workbox 键检查，不是重新计算所有脚本摘要。

## 独立样例计数

CFR 903 对与上轮四条名称对按原文去重，共 906 对，重复项为 Mallard。另计原有 Willet 拆分及本轮三个历史标签冲突，共 910 条不同断言，其中风险 4 条。数量超过 500，风险距 100 还差 96，且英文、北美保护名录偏重，未达到正式科学验收。没有将同一入口的不同引擎、方向、旧名变体或 202 个差异另计。若仅统计外部明确证明拆分成员的事件，仍只有 Willet 一例。

首次测试错误地要求待核卡重复显示原英文，两引擎均失败。改为检查输入记录学名的种加词及目标译名与复制按钮缺席后，两引擎各两项通过。共 433 行名录差异，两个引擎的 differences.tsv 均为 SHA-256 96f8c93ca8156dfbf799ba99edfb9158d17ee6ac4c047e6233058bcab54f81ba。恢复包另附一份。应用不读取法规样例，不能据样例更新建立跨名录证据。
