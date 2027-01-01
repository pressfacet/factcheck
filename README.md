# PressFacet fact-checking · 新闻之镜查证工具

[English](#english) · [中文](#中文)

## English

[PressFacet](https://pressfacet.com/en/) is an independent, third-party media project. It gathers news at scale and combines language processing with statistics to test whether coverage is fair. This repository has the skills and the measuring code. Everything here works from public pages and public data.

### Start in one line

```sh
npx skills add pressfacet/factcheck -g -s factcheck -a claude-code codex -y
```

Then give your assistant a link. You get one complete report, with a source for every verdict:

```sh
claude '/factcheck https://example.com/story'
codex '$factcheck https://example.com/story'
```

This installs one skill, [factcheck](skills/factcheck/SKILL.md). It needs an assistant that can search the web. For other assistants, paste the contents of that file into a new chat and add your link.

<details>
<summary>More detailed skills for a single kind of problem</summary>

| Skill | Use it to |
| --- | --- |
| [factcheck-claims](skills/factcheck-claims/SKILL.md) | Break a story into claims and reach a verdict on each |
| [factcheck-sources](skills/factcheck-sources/SKILL.md) | Trace a claim to its origin and see whether reports are independent |
| [factcheck-headlines](skills/factcheck-headlines/SKILL.md) | Test whether a headline says more than its story |
| [factcheck-numbers](skills/factcheck-numbers/SKILL.md) | Check denominators, comparisons and arithmetic |
| [factcheck-media](skills/factcheck-media/SKILL.md) | Find the original of a picture or video, and check who, when and where |
| [factcheck-fairness](skills/factcheck-fairness/SKILL.md) | Compare how outlets treat the same event or similar people |
| [factcheck-review](skills/factcheck-review/SKILL.md) | Argue the other side and verify every quotation before publishing |

To install these as well, replace `-s factcheck` with `-s '*'`.

</details>

The standards and projects we drew on are in [SOURCES.md](SOURCES.md).

### Reports and their data

Every report we publish is in [pressfacet/investigations](https://github.com/pressfacet/investigations), with the stories it compared as CSV and JSON where there is a comparison.

### Compare coverage of one event

Needs Node.js 22 or later, and nothing else.

```sh
node coverage/run.mjs examples/rate-decision.json > table.csv
```

The example reads three hours of [GDELT](https://www.gdeltproject.org/), a public index of world news, and lists headlines about a US interest rate decision. Copy the example file to describe your own event.

1. **Collect** (`collect.mjs`, `gdelt.mjs`). Reads the period piece by piece. A piece that can't be read is reported as a gap, never as zero stories.
2. **Prepare** (`prepare.mjs`). Counts each page once, keeps other headlines it has had, and applies the query. Pages with no printed publication time are listed last for you to check.
3. **Code.** Open the table, remove unrelated stories, and fill in `category` and `main`. The label columns only say that a word is in the headline. Decide yourself whom it refers to.
4. **Measure** (`measure.mjs`). `shares` compares how often headlines carry a label. `retentionGap` compares two facts that are both in the body. `surplus` shows where an outlet's extra coverage went.

### Limits

GDELT has no article text and misses many pages, including some from large outlets. A story missing from it may still have been published. One event cannot establish a motive or a lasting pattern.

## 中文

[新闻之镜](https://pressfacet.com/)是独立的第三方媒体项目。我们从大规模新闻中自动获取数据，结合自然语言处理和统计方法，检验报道是否公平。本仓库提供查证用的技能和统计代码，全部只用公开网页和公开数据。

### 一行命令开始

```sh
npx skills add pressfacet/factcheck -g -s factcheck -a claude-code codex -y
```

装好后把链接交给助手，会得到一份完整报告，每个结论都附来源：

```sh
claude '/factcheck https://example.com/story'
codex '$factcheck https://example.com/story'
```

这条命令只装一个技能：[factcheck](skills/factcheck/SKILL.md)。助手需要能上网搜索。用其他 AI 产品时，把这个文件的内容粘贴到新对话，再附上链接即可。

<details>
<summary>针对单类问题的细分技能</summary>

| 技能 | 用途 |
| --- | --- |
| [factcheck-claims](skills/factcheck-claims/SKILL.md) | 把报道拆成能查证的说法，逐条给出结论 |
| [factcheck-sources](skills/factcheck-sources/SKILL.md) | 追到最初的出处，看几家报道是不是同一个来源 |
| [factcheck-headlines](skills/factcheck-headlines/SKILL.md) | 检查标题有没有超出正文 |
| [factcheck-numbers](skills/factcheck-numbers/SKILL.md) | 核对分母、比较对象和计算 |
| [factcheck-media](skills/factcheck-media/SKILL.md) | 查图片和视频的原始出处，核对是谁、何时、何地拍的 |
| [factcheck-fairness](skills/factcheck-fairness/SKILL.md) | 比较媒体对同一事件或同类人物的报道 |
| [factcheck-review](skills/factcheck-review/SKILL.md) | 发表前站在对方立场挑错，并核对每句引文 |

想一起安装，把 `-s factcheck` 换成 `-s '*'`。

</details>

参考过的行业标准和项目见 [SOURCES.md](SOURCES.md)。

### 报告与数据

我们发布的每篇报告都放在 [pressfacet/investigations](https://github.com/pressfacet/investigations)，做了报道对照的附逐篇数据（CSV 和 JSON）。

### 对照同一事件的报道

只需要 Node.js 22 或更新版本。

```sh
node coverage/run.mjs examples/rate-decision.json > table.csv
```

示例读取公开新闻索引 [GDELT](https://www.gdeltproject.org/) 三小时的数据，列出有关美国利率决议的标题。复制示例文件，改成你要查的事件即可。

1. **采集**：分段读取。读不到的时段会标为缺口，不会当成零篇。
2. **整理**：同一页面只算一次，保留它用过的其他标题，再按检索式筛选。没有标明发布时间的页面排在最后，需要你核对。
3. **编码**：打开表格，删去无关报道，填写 `category` 和 `main`。标签列只表示标题里有这个词，指的是谁要由人判断。
4. **统计**：`shares` 比较标题提到某项的比例，`retentionGap` 比较正文都写了的两件事谁进了标题，`surplus` 查看某家媒体多发的报道集中在哪里。

### 边界

GDELT 没有报道正文，也会漏掉不少页面，包括大媒体的页面。在里面找不到，不等于没有报道过。单一事件不能证明动机或长期偏向。

## Licence · 许可

[MIT](LICENSE). News metadata comes from the [GDELT Project](https://www.gdeltproject.org/) when you run the code. None is stored here. Headlines belong to their publishers.
