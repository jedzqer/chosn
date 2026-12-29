# chosn

> [!IMPORTANT]
> **chosn 已由 [轻叙（Qingxu）](https://github.com/jedzqer/qingxu) 取代。** 后续更新将在轻叙发布。
>
> [下载轻叙（Android / Windows）](https://github.com/jedzqer/qingxu/releases) · [查看使用说明](https://github.com/jedzqer/qingxu#readme) · [反馈问题](https://github.com/jedzqer/qingxu/issues)

打开轻叙，在侧栏选择「决策」，即可通过 OpenRouter 做是非判断、单选或多选。轻叙还支持评分和查看决策历史。

<details>
<summary>查看 chosn 旧版说明与开发文档</summary>

周末去哪儿？午饭吃什么？出门要带伞吗？**chosn** 是一款帮你做日常选择的 Android App。写下问题和备选项，补上预算、时间或照片，就能看到决策模型给每个选项的概率，一眼看出它更倾向哪个、差距有多大。

## 试试这三个问题

| 模式 | 可以这样问 | 你会看到 |
| --- | --- | --- |
| 是非 | 今天骑车去上班合适吗？ | 两个答案各自的概率，答案文字可自定义 |
| 单选 | 午休只有 30 分钟，三家餐厅选哪家？ | 各选项的概率分布，可以为每项补充选择条件 |
| 多选 | 周末去徒步，雨衣、防晒霜和登山杖哪些值得带？ | 每件物品各自的适用概率，可以为每项补充适用和不适用条件 |

拍到了菜单、活动海报或穿搭照片？用「＋图片」把它加到情景里。决策完成后，问题、图片和结果会保存在手机的历史记录里。条件变了，可以从历史记录点「恢复到编辑器」，改一改再试。

## 在 Android 上试用

准备好 Android 开发环境和一台已连接的设备或已启动的模拟器，在项目目录运行：

```bash
npm install
npm run android
```

1. 打开 App，点右上角的齿轮，填入自己的 OpenRouter API 密钥并保存。模型留空时使用 `typesafe/jev-1.14`。[创建 OpenRouter API 密钥](https://openrouter.ai/keys)
2. 回到首页，填入问题，选择模式和选项，再点「发送」查看结果。

API 密钥通过 SecureStore 保存在设备上。点「发送」时，问题、情景、选项和附带图片会发给 OpenRouter 生成结果。

目前界面和 API 调用已实现，真机上的真实密钥联调尚待验证。

## 实现

App 使用 Expo、React Native 和 TypeScript，通过 `@openrouter/sdk` 调用 OpenRouter Decisions API。是非使用 `noul`，单选使用 `choice`，多选为每个选项发起独立的 `noul` 判断，因此多选概率之和可以超过 100%。

是非和单选用绿色突出概率最高的选项。多选用绿色突出概率超过 50% 的选项。其余选项显示为红色。

## 目录

- `src/app/` 主界面、设置和决策历史页面
- `src/decide.ts` 构造 Decisions 请求并解析结果
- `src/storage.ts` 本地存储密钥和模型设置
- `src/types.ts` 类型定义
- `src/history.ts` 本地存储决策历史和图片

## 许可证

尚未选择。

</details>
