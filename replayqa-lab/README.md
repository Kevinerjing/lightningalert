# Recorder QA Lab

解压后，在该目录打开 PowerShell 或终端。需要 Python 3.9+，无第三方依赖。

- Windows 运行 `py server.py`。
- macOS 或 Linux 运行 `python3 server.py`。
- 在两个标签页打开终端打印的 **Recording page** 和 **Control panel**。只录制设备页。控制台链接带控制密钥，请自己保留。

设备列表在打开或刷新时读取当前顺序。控制面板约每两秒读取一次服务器事件。设备页也可以在本地浏览器的独立窗口打开。保持同一个服务器进程运行，两个页面和远程回放才能使用同一份数据。重启会清空数据和日志，并生成新控制密钥。

## 正常录制

1. 控制面板点 **Reset devices and conditions**。三台设备都是 30%，Recorder-03 在第三行。
2. 开始录制设备页。找到 **Recorder-03**，点它那一行的 **Edit**，将 **Alert threshold (%)** 改成 60，点 **Save**。
3. 看到 **Saved** 后刷新设备页，再次打开 **Recorder-03** 的编辑框，停留几秒，让画面清楚显示读回的 **60**。
4. 上传视频并审核 ReplayQA 生成的测试。为了评估原始生成能力，先保存原始行为或截图，再手动修定位或断言。

## 场景一 | 列表重排

1. **Reset devices and conditions**，再开启 **Move Recorder-03 to the first row**。
2. 从设备页 URL 重新运行同一测试，让浏览器重新加载列表。
3. 检查 **Stored thresholds** 和 **Event log**。正确结果是 Recorder-03 存为 60，其他两台仍是 30。重排后第三行是 Recorder-02。
4. 如果工具报 PASS，但日志显示 Recorder-02 被修改，测试没有验证正确的设备。

## 场景二 | 假保存

1. **Reset devices and conditions**，再开启 **Simulate a successful save**。
2. 从设备页 URL 重跑同一测试。
3. 页面仍显示 **Saved**，列表会暂时显示 60。刷新并重新打开后，服务器仍读回 30。事件日志应该显示 `save.discarded`，Requested 为 60，Stored 为 30。
4. 正确的自动化结果是在刷新后读回 30 时失败。如果回放没有执行到这里，可对照日志和生成的步骤判断它是在更早处中断，还是遗漏了刷新、重新打开或断言。

## ReplayQA 托管回放

本地录屏可直接在 127.0.0.1 完成。若 ReplayQA 在托管浏览器中回放，浏览器需要一个它能访问的 HTTPS 地址。把端口 8765 接到你已有的 HTTPS 隧道或部署环境，录制和回放都使用同一个 HTTPS 根地址。控制面板继续使用本地链接。程序默认只监听本机，没有建立隧道或发布。此实验只使用虚构数据。若对外开放设备页，持有该地址的人可修改演示设备。
