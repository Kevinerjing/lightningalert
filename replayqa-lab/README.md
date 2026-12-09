# Recorder QA Lab

录屏入口是 `/replayqa-lab/`。独立控制面板是 `/replayqa-lab/control.html`。
这是由 HTML、CSS 和浏览器 JavaScript 组成的静态应用，无须启动 API 服务或安装依赖。

## 正常录制

1. 在控制面板点 **Reset devices and conditions**，再打开录屏页。三台设备都是 30%，Recorder-03 在第三行。
2. 录制 Recorder-03 的 **Edit → 输入 60 → Save → 看到 Saved**。
3. 刷新页面，重新打开同一台设备，让录像清楚显示读回的 **60**，并在生成用例中确认有字段值断言。

## 本地回放或同一浏览器内验证

录屏页和控制面板在同一浏览器、同一网站下共享数据。每次先重置，再打开对应开关，刷新录屏页以加载当前列表顺序。

| 条件 | 正确结果 |
|---|---|
| **Move Recorder-03 to the first row** | 同一个测试仍修改 Recorder-03，其他两台保持 30。 |
| **Simulate a successful save** | 页面显示 Saved，并暂时显示 60。刷新后实际读回 30，生成的测试应在断言处失败。 |

事件日志记录设备、原值、请求值和实际存储值。日志随操作更新。控制面板中 **Clear log** 单独清除日志。

## ReplayQA 云端回放

云端浏览器有独立的本地存储。用控制面板里的 **Cloud replay links** 生成指定场景的 URL，再把该 URL 设置为 ReplayQA 的回放起始地址。重跑时刷新控制面板再复制新链接，确保设备从 30 开始。重排和假保存链接分别会初始化对应条件，不需要云端浏览器访问控制面板。

事件日志保存在执行操作的浏览器里。若云端回放会话允许继续导航，将录屏 URL 的路径换为 `/replayqa-lab/control.html` 并保留同样的查询参数，可在该会话里查看日志。本地控制面板无法直接读取托管浏览器的日志。
