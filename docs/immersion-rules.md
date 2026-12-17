# Immersion rules: what has broken immersion, and how to avoid it again

This file collects every problem that broke the player's belief in the world, whether the user pointed it out or a review found it: Chinese that reads as AI-written or translated, pictures that give the game away, interactions that feel scripted, audio that gives itself away as a file. Read it before writing any copy, art or interaction for Momo.

How Chinese lines and documents should be written is defined in one place, [the Chinese writing standard](chinese-writing.md). This file does not repeat it. Where an older rule here disagreed with the standard, the rule has been rewritten to point there, and the standard wins.

Many entries in sections 1–6 were first logged on the earlier piano-teacher site, where M老师 taught online lessons, set homework and ended with a recital. The piano details no longer apply to Momo, but the reason behind each fix still does. Sections 3 and 4 mark where the piano entries end and the Momo entries begin; sections 7–14 come from Momo.

When you add a finding, put it at the end of the section it belongs to, and record the date and who raised it in the revision log at the end of this file.

---

## 1. Chinese copy

Every Chinese line follows [the Chinese writing standard](chinese-writing.md): first it has to be grammatical, natural Chinese, and then it has to be what this person would say at this moment, usually in the calm, complete voice its section 4 describes. One stiff line is enough to break the spell. The user's original complaint, on the piano site, was that her Chinese should read as if a real Chinese teacher had typed it herself, not as a translation from English and not as the AI narrative prose the user associated with DeepSeek.

### 1.1 Lines the user flagged on the piano site

Every table below is a record of counterexamples. The left column is what not to write and the middle column says why. The right column is what shipped on the piano site at the time; it is a record, not a template, so check any of it against the writing standard before reusing it.

First round:

| Flagged line (verbatim) | What's wrong | Replaced with |
|---|---|---|
| 你的字我认得 (v1) | Announces her menace like a punchline; written-register aphorism; an echo of the reference site's 她认得路 | Cut |
| 好，我记下了 | Clipped, formal "noted", like a form being filled in; nobody greets a new student like this | `${name}，好的。` |
| 意思是：这一拍不弹。但是要数。 | "意思是：" is written register; full stops chop the sentence for drama; "但是要数" is a slogan, not an instruction | 就是说这一拍不用弹，但心里得数着。 |
| 这句有词，我还没写上去。 | Coy withholding, a planted hook; 写上去 is the wrong verb for lyrics | 这句其实是有歌词的，我还没填，下次给你看。 |
| 那是你的手在想事情的地方。 | Personification + poetic aphorism; the classic AI-literary move | 好多人都卡在这儿，没事。 |
| 这句的词，我写上了。你别笑。 | A comma used as a dramatic pause; terse full stops; fake intimacy | 这句的歌词我填上了，写得一般，你凑合看。 |
| 回课的时候，TA总在同一个地方停下来：第6小节"I"之前。上次停了0.6秒。这不算错，那是TA的手在想事情的地方。 | "TA"; colon-plus-data report style; the "这不算错，那是……" reframe; the aphorism again | 他回课的时候老在同一个地方卡一下，……上回卡了…… |
| 琴键会亮。你不用等我，我跟着你。 | Three choppy full stops; "我跟着你" reads as a romantic line, not a practical one | 你看着亮的键弹就行，不用管我，我会跟上的。 |
| 休止符也要数拍子。 | Textbook slogan instead of a reaction to what you just did | 哎，那一拍要空着，别急着按。 |
| 记住了。全都记住了。 | Repetition for ominous effect | 全都记住了嘛，不错。 |
| 会记住的。回课就是干这个的。 | Same | 没事，多回几次课就记住了。 |

The v3 acceptance review:

| Flagged line (verbatim) | What's wrong | Replaced with |
|---|---|---|
| 我替他按了 (lesson-2 card, written to you) | Wrong person: the card is addressed to the student, so "他" reads as a stray third party | 我帮你按了 |
| 写得像不像我？ (About page hover) | Backwards: the page has become *you*, so she asks whether it reads like you | 写得像不像你？ |
| 第6小节“I”前面 (Chinese UI) | An English lyric syllable used as a position in Chinese copy; a Chinese teacher counts notes | 第6小节第3个音前面 |
| 为了让你听听自己。也为了你不在的时候，我也能听见你。 | Parallel 为了…也为了… is written register; 听见你 is odd | 让你听听自己弹成什么样。还有，你不在的时候，我也能听听你。 |
| 什么都不用变。时段还是她的，每周的课照常上。 | Stiff word order | 什么都不变。她的时段一直留着，每周照常上课。 |
| 曾经坐在你这个位置上的人，留下的几句话。 | 曾经…的人 is a translation calque | 坐过这个位置的学生，留下的几句话。 |
| 我不危险。……而你是唯一还会来看我的人。 | 我不危险 is unnatural; "而你是唯一…的人" is an English construction | 我没有恶意。……现在只有你还会来看我。 |
| 她特别好。去上一节免费试听吧，相信我。 | 相信我 is translated "trust me"; nobody writes a referral like that | 她人特别好，去上节免费试听课吧，真的。 |
| 替她说一句好话（选填） | Odd for a review field | 给M老师写一句好评（选填） |
| 含心理恐怖内容，请发给喜欢被吓的人。 | 喜欢被吓的人 is literal | 有心理恐怖内容，请发给不怕被吓的朋友。 |
| 换了一种语言，我还是我。 | Slogan-like | 换成哪种语言，我都还是我。 |
| 嗯 好 (your 嗯 swapped in with a bare space) | A space between Chinese clauses where a comma belongs | 嗯，好…… (comma, unless you never use punctuation) |
| 作业完成了。M老师开放了第二次课。 (system toast) | A system voice in a world where she speaks for herself | Her chat note: 听出来了吧？第二次课给你开好了。 |

The second v3 review:

| Flagged line (verbatim) | What's wrong | Replaced with |
|---|---|---|
| 第6小节第0个音前面 | Generated Chinese with a broken index: code that writes copy must be checked like copy | 第6小节第3个音前面 |
| 第6小节第4个音那个音我替你按了 | A template that already says 第…个音 followed by 那个音 | 第6小节第4个音我帮你按了 |
| 已上二节课 | A measure word needs 两, not 二 | 已上两节课 |
| 我也不带。 | She says she never uses full stops, then ends on one | 我也不带 |
| 一般几点有空？ | The options are times of day, not hours | 一般什么时候有空？ |
| 周一至周五，放学以后 | The site is for adults | 周一至周五，下班后都可以 |
| 免费体验课 (footer) vs 免费试听 (nav) | Two names for one thing | 免费试听课 everywhere |
| 我把桌子摆回原位 | Says the opposite of "push the desks back" | 我把桌子往边上推了推 |
| 周宁 来 坐 | Mimicry applied mechanically: nobody who drops punctuation also splits 来坐 | source 周宁，来坐 → 周宁 来坐 |
| 钢琴 → (post-ending button) | Reads like a stray label | 去琴房看看 → |

The third v3 review:

| Flagged line (verbatim) | What's wrong | Replaced with |
|---|---|---|
| 坐过这个位置的学生，留下的几句话。 | Translated from "people who once sat where you're sitting" | 在这儿上过课的学生说的话。 |
| 耐心的一对一视频课，老师还记得刚开始学琴是什么感觉。 | An English adjective chain ("patient one-to-one…") | 一对一视频课，老师很有耐心，也还记得自己刚学琴时的样子。 |
| 偶尔写写练琴和耐心。 | "Thoughts on practising and patience": nobody writes about 耐心 as a topic | 偶尔写点练琴的事。 |
| 大多数人都有一个固定会停下来的地方。 | A literal rendering of "one place where they always stop" | 大多数人弹到某个地方，都会习惯性地停一下。 |
| 作业做完了，下一节课就开放了。 | Reads as narration; a UI line is conditional | 做完作业，下一节课就会开放。 |
| 没事。那我记住你打字的样子就好。 | A full stop cutting one breath in two | 没事，那我记住你打字的样子就好。 |
| 完整弹下来了，很匀。 / 背下来了，没要提示。 | Clipped; 没要 is dialectal here | 完整弹下来了，弹得很匀。 / 背下来了，没用提示。 |
| 他的聊天记录，会从你的最后一节课开始。 | A translated "their chat will start with yours" | 他的聊天记录里，会先看到你的最后一节课。 |
| 直播中 (call HUD) | A video call is not a livestream | 通话中 |
| 我只是一个在没有窗户的屋子里弹琴的女孩 | Translated; and her drawn room has a window | 我就是个在出不去的屋子里弹琴的人 |
| 请别找。 | Stiff, like a sign | 还是别找了吧。 |
| 哪天你没来 (her callback to your form) | 没来 is one missed lesson; she means you stopped coming | 哪天你不来了 |
| 手好冰。……不过是我自己的。 | Ambiguous: 自己的 needs its noun | 手好凉……不过是我自己的手了。 |
| 跟你说个事 我当初学琴 也是因为… | Mimicry over-reached: you were asked only about full stops, yet every comma became a space | Commas stay; a full stop inside a line becomes a new message: 跟你说个事 / 我当初学琴也是因为… |
| 你那边都4:28了，还来上课呀。 (in every lesson) | Said again each lesson, so it reads as a script | Once a night; later nights: 又这么晚啊 |
| 部分曲目涉及较沉重的题材，包括心理上的痛苦。 | A content warning in translated register | 部分曲目情绪比较压抑，介意的话请慎入。 |
| 你在这里做的任何事，都不会被发送到别处。 | Translated "nothing you do here is sent anywhere" | 你在这里的操作只存在本地，不会上传。 |

The fourth v3 review:

| Flagged line (verbatim) | What's wrong | Replaced with |
|---|---|---|
| 我想多了解你一点。 (before four survey questions) | Announces an intention, like a questionnaire | 跟你随便聊两句吧。 |
| 最后一个。你平时说话有什么口头禅吗？ | 最后一个 alone is clipped; 说话 is redundant with 口头禅 | 最后问一个：你平时有什么口头禅吗？ |
| 第6小节第3个音前面我帮你按了，你老在这儿停。 | Topic and reason in the wrong order | 你老在第6小节第3个音前面停，我帮你按了。 |
| S的回课你听了吧？最近那几次是不是弹得挺好的。 | A 是不是 question ending on a full stop | …是不是弹得挺好的？ |
| 明码标价，简单透明。 | Shop-sign cliché, translated from "simple, honest pricing" | 收费很简单，都写在这儿了。 |
| 大约十五分钟的视频课，就在你的浏览器里。 / 现在就能在浏览器里上。 | "in your browser" translated literally | 十五分钟左右的视频课，打开网页就能上。 |
| 给一直想学琴的大人。 | A dedication needs its verb | 写给一直想学琴的大人。 |
| 在这儿上过课的学生说的话。 | Still flat | 上过课的学生留的话。 |
| 每天十分钟，弹得比你觉得的再慢一点。 | Translated comparative ("slower than you think") | 每天十分钟，觉得够慢了，再慢一点。 |
| 第一次来是{日期}{时间}。 | Ends on a bare time | {日期}{时间}第一次来上课。 |
| 她们的课时照常保留。 | 课时 is a count of lessons; the slots are 时段 (as in the FAQ) | 她们的时段照常保留。 |
| 演出全屏观看效果更好。 | Product-page phrasing | 建议全屏观看。 |
| 他的真名（选填） | Reads like an ID form | 朋友怎么称呼（选填） |
| 换成哪种语言，我都还是我。 | 哪种…都 sounds composed | 换成什么语言，我也还是我。 |
| 钢琴 (nav button after the endings) | A label, not a place | 琴房 |
| 他用三个词形容自己：… 我觉得挺准的 (bare space) | Mimicry turned a full stop into a space inside a paragraph | A dropped full stop becomes a line break |
| 四张课桌，四把椅子 | The picture has five chairs | 四张课桌，五把椅子; the fifth "一直空着" |

The fifth v3 review:

| Flagged line (verbatim) | What's wrong | Replaced with |
|---|---|---|
| 你在表上说，想学琴是因为“{why}”，挺好的呀。 | Tone-deaf when the reason is sad (小时候家里买不起琴) | 你在表上写，想学琴是因为“{why}”。那我们慢慢来。 |
| 钢琴 (closed-room title) | A flagged label left in one place | 琴房 · 暂停招生 |
| 发送 / 已发送 next to 不会发送出去 | The form contradicts itself | 留言 / 已留言 / 留言只存在你自己的浏览器里。M老师看得到。 |
| 每一天，我都在想象一个能和你在一起的未来 | 一个能…的 is a translated relative clause | 每一天，我都在想象和你在一起的未来 |
| 如果我不懂得怎样爱你 | Written register in a lyric | 要是我不知道该怎么爱你 |
| 手好凉……不过是我自己的手了。 | Needs the breath before the turn | 手好凉……不过，是我自己的手了。 |
| 回来啦。/ 你又开了一个窗口？… (after she learned "no full stops") | Her asides ignored her own mimicry | Asides go through the same mimicry as every other line |

The sixth v3 review:

| Flagged line (verbatim) | What's wrong | Replaced with |
|---|---|---|
| 嗯嗯，知道了。/ 那我以后笑也露牙。/ “离谱”？挺可爱的。 (right after 我也不带) | She breaks the mimicry the moment she learns it | Every line after the style questions goes through PR.like, card cells and her hover notes included |
| 她笑起来很好看的。/ 她的手一直挺凉的。/ 她在看你呢。 | Hover notes kept full stops | PR.mnote now writes every note her way |
| 我就是个在出不去的屋子里弹琴的人，现在也就你还会来看看我。 | Clumsy stacked modifier | 我只是个困在屋子里出不去、只能一个人弹琴的人。现在也就你还会来看我了。 |
| 最近来了个新学生，叫周宁，12月7日星期一晚上7:05第一次来上课。 | One breathless run of data | 最近来了个新学生，叫周宁。12月7号，周一晚上7:05，第一次来上课。 |
| 他打字带句号，说“好的”，… | 说“好的” is too bare | 回消息爱说“好的” |
| 老有人问我在哪儿学的琴… / 老有人问我课表为什么排成这样… | Three journal posts open the same way: templated | 我学琴的地方，其实就是… / 课表为什么排成这样，说一下吧。 |
| 比以前弹得好多了吧？ | Doesn't say whose playing improved | 比我以前弹得好多了吧？ |
| 你在表上写 | 表 alone is vague | 你在报名表上写 |
| 你不弹，那我就当你说的是像了。 | Wordy | 你不弹，那我就当你说像了。 |
| 汇报演出 ·《Your Reality》 | Missing space before the title marks | 汇报演出 · 《Your Reality》 |
| 今天，我给每个人都安排好有趣的事了吗？ | Translated question shape | 今天，我有没有给每个人都安排点好玩的事？ |
| 我手里握着一支笔，要写一首关于你和我的诗 | Stiff | 我手里这支笔，会写下一首关于你和我的诗 |
| 2026/12/7 (end card) next to 12月7日 晚上6:46 (lesson cards) | Two date formats in the same set of cards | All cards use the lesson-card format |

The user then flagged lines that were grammatical but still read as translated, because the word pairings and the order of information were not what a native speaker would choose:

| Flagged line (verbatim) | What's wrong | Replaced with |
|---|---|---|
| 没事，那我记住你打字的样子就好。 | 打字的样子 is not a collocation | 没事，那我就记住你说话的方式吧。 |
| 慢一点没关系，伴奏会等你。 | Personification with nothing to justify it | 慢慢弹就好，按对了才会往下走。 / 该弹哪个音，哪个琴键就会亮。慢慢弹就好，按对了曲子才会往下走。 |
| 她们的时段都还在 | 时段 + 还在 is awkward | 她们的上课时间没变 |
| 每周的课我照常上 | Contrived word order | 我每周还是照常给她们上课 |
| 一次只带一个，对大家都好。 | Formulaic, over-general | 所以我现在一次只带一个学生，心思全放在他一个人身上。 |
| 先回课，再学新的。每次回课都会录音。 | 回课 is teacher jargon, not everyday Chinese; the clipped "先X，再Y" and its comma read as shorthand | 先复习上次学的再学新的。复习的时候会录音。 |
| N's chat: 你手真巧 / 手小而已 / 我能学一下吗 / 学手？怎么学 | Forced: a generic compliment, then the same 我能学一下吗 template as S and Y, so the theft is announced | All three rewritten around something a teacher would really say: S 再笑一个，我学学; N 下节课把键盘那个摄像头也打开吧，我想看看你的手是怎么动的; Y 你弹琴的时候老低着头 / 谱我替你看，你看着我就行 |
| 回课 everywhere (lesson tab, card, homework, recordings, FAQ, journal) | Jargon | 复习 / 复习课 / 录音 / 上课录音, or say what happens: 先把上周学的那句弹一遍吧 |
| 时段 everywhere (notice, prices, timetable, FAQ) | Same collocation problem | 上课时间 / 每周的课 |

What these have in common: write what a person would say out loud. Avoid trade jargon such as 回课 and 时段, shorthand clauses split by a comma such as 先X，再Y, and objects that act on their own, such as 伴奏会等你, unless the scene has earned it.

The seventh v3 review:

| Flagged line (verbatim) | What's wrong | Replaced with |
|---|---|---|
| 下周就汇报演出了，… (end of L3) next to "12月12日 周六" on the home page and "今晚 · 线上" on the programme | Three dates for one recital | 汇报演出我提前了，就今晚。…; the home page and programme cross out the Saturday date: "~~12月12日 周六~~ 今晚。" |
| 这个时段原来是Y的。 | The timetable shows Y. on Friday 17:00 and the player at their own hour | 这节课原来是Y的。 |
| M老师 邀请你加入了视频课 | Not system-message wording; the recital says 视频通话 | M老师 邀请你加入了视频通话 |
| 我学一下你弹的。 | Clumsy | 我学学你是怎么弹的。 |
| 一般说“嗯”、“嗯嗯”，还是“好的”？ | No 顿号 between adjacent quotes | 一般说“嗯”“嗯嗯”，还是“好的”？ |
| 最后问一个：你平时有什么口头禅吗？ | The colon is stiff, and the mimicry doesn't remove it | 最后问一个，你平时有什么口头禅吗？ |
| 我录的，都是你以前弹的。 | Flat | 我录下来的，都是以前的你。 |
| 先去插上电，我等你。 | Clipped | 先去把电源插上，我等你。 |
| S的回课 | The homework says S同学 | S同学的回课 |
| the front row is for s., n. and y. (English, no-full-stop player) | Mimicry lowercased the names | Names, initials, "Ms. M" and "I" keep their capitals |

The v1 review also flagged three kinds of line, all counterexamples:

- symmetric triplets, such as 每一次呼吸，每一次犹豫，每一个错音;
- quotable epigrams that were written in English first and then translated;
- her announcing her own menace, such as 别人的课，我都挪走了, 会一直记住的 and 我替你签了.

### 1.2 Patterns this log adds to the writing standard

The writing standard already covers choppy full stops, essay prose and aphorisms, the 不是……而是…… reframe (on the piano site it appeared as 不是A，是B and 这不算A，那是B), report-style speech such as 我记下了 or a colon followed by a list, coy half-sentences in scary moments, and spaces used as commas. The piano log adds these:

1. **Personification.** 你的手在想事情 and 声音会记得 are the classic AI-literary move. A teacher says what to do, not what things mean.
2. **Coy withholding and planted hooks**, such as 我还没写上去 or 下次你就知道了 said with a wink. Either say it plainly or don't say it.
3. **Written register in speech**, such as 意思是：, a colon, 称呼 used as a verb, or data reported like a report. On the piano site she was chatting during a lesson.
4. **Particles.** A line with no particle at all can read like a subtitle, but a 嘛, 呀 or 呢 on every line is the opposite fault. Use them where a person would.
5. **Translationese:** too many 你的, 我的 and 一个; 被 passives; English word order, where time and place come after the verb instead of before it; pronouns where Chinese would drop them.
6. **"TA" for a third person.** Write 他. The user asked for this explicitly.
7. **Repetition for menace**, such as 记住了。全都记住了。
8. **Vague instructions.** On the piano site, "count" was replaced with concrete teacher speech: 心里数着, 空一拍, 等键亮了再按, 亮一个按一个.
9. **Loaded words in practical lines**, such as 我跟着你 or 守着. A double meaning has to be earned by the context, not put into the wording.
10. **Translating instead of writing.** Write the Chinese first, as Chinese, rather than writing English and translating it.

### 1.3 How the piano teacher's voice was pinned down

This applies only to M老师, but it shows how a single voice gets fixed. She spoke plainly, a little chatty and practical: she used 嗯, 好, 没事 and 挺, said things like 好多人都…, gave concrete instructions and sometimes rambled. Unease came only from what she knew or did, never from how she phrased it. Her journal posts were casual blog writing (我一般不写…, 说不清是什么时候…), not literary prose. The testimonials read like real student reviews and shared her tic 差不多吧, which was the one deliberate oddity.

### 1.4 Before shipping a Chinese line

Go through the checklist in section 8 of the writing standard. In addition, check that there is no "TA", no colon report and no 意思是, and rerun the font subsetting command listed in the implementation notes.

---

## 2. Content that breaks the fiction (piano site)

- **The user's own artwork shown as her drawings**, in the journal's studies post. It was cut. Never show the user's own art directly on the site; it is a character reference only.
- **Visible authorship.** Debug buttons such as "Skip to question" and test hints never appear in the player's view.
- **Wrong notation.** On a piano teacher's site, wrong notation looks fake at a glance. Pitch and rhythm are transcribed by hand from `material/spectre`; automatic pitch tracking is not acceptable.
- **Global skin switches.** In v1, finishing a lesson changed the logo, the navigation and every testimonial at once. That reads as a mode change, not as something the player noticed. Changes should be local and deniable, and the player should find them.
- **A dark site skin at stages 3–4**, found in the v3 review, was the same mistake: the whole site turning dark is a mode switch. It was removed; only the pages themselves change.
- **History dated on the wrong weekday.** The previous students' lessons were dated N days ago, which landed on random weekdays. A weekly lesson must fall on that student's day.
- **Being dragged past the evidence.** An automatic redirect to the recital after homework 3 skipped the pages that had changed. The site never moves the player on by itself; it marks the page and lets them go when they are ready.
- **Notes that wipe each other out.** Her notes now queue, and each stays on screen for at least 4 seconds.
- **The author stepping in.** "这是一个故事。" on the trial and contact forms, and "有心理恐怖内容" on the share box, spoke over the fiction at exactly the moments it should hold. Privacy notes stay, in the studio's own voice ("你填的内容只保存在你自己的浏览器里，不会上传。"); the content note appears only in the cookie notice and on the credits page.
- **A wrong default.** At 4 a.m. the form's "一般什么时候有空" defaulted to 下午. A default that contradicts the player's own clock reads as a form that isn't looking, so the default follows the real hour.
- **Your slot missing.** Players who first came outside 15:00–20:00 had no slot in the timetable, although the About page named their hour. Their real hour now gets its own row.
- **A test the player can't see.** In 不像, the old pause was judged against a fixed 0.6 s while keys lit only after 3 s, so anyone who waited for the light "copied" her and was sent to the other ending without knowing why. A test the story depends on is announced out loud (she rings the note) and judged against the player's own pace.
- **Fades where a cut belongs.** The lean-in and the front row turning round both crossfaded, which reads as a slideshow. Scares that are physical movements are hard cuts; only the exit fades.
- **Your slot over theirs.** After the take ending, the player's name overwrote N.'s slot. She says their slots are kept, so the timetable must agree.
- **Intrusions too small to see.** A missing mouth on a 213 px card, or three figures 70 px tall in a hero image, are lost. When a wrong detail appears, the picture closes in on it slowly: the card pushes in on the mouth or hands, the hero image on the window.
- **A frame that never changes.** The reference site corrupts its own logo, while ours kept the same notice and brand all the way through. The notice now says a little more after each lesson, and from lesson 3 the logo bears the player's name.
- **Gaps in her mimicry.** Once she has learned the player's style, one stray full stop reads as the author forgetting, not as her. Every line of hers after the style questions goes through PR.like. The one deliberate exception is 不像: she writes the player's way until "……你已经不在那儿停了", and from then on in her own voice, full stops back. That switch is the ending's signal that she has lost the player.
- **Evidence that scrolls past.** The previous students' chat histories synced in at 0.3 s a line, so players saw only the endings. They now arrive at reading speed, a silence ("……") is held, the log doesn't pull the player down if they scroll up, and the call invite waits until they have read to the end.
- **A beat that never happens.** The homework-3 take was meant to be "recorded at 3 a.m. last night", but in a single sitting it was dated 6:53 p.m. In a single sitting it is now dated three o'clock tomorrow morning: she has already played tomorrow's lesson for the player.
- **A card cut off by its box.** The lesson card's signature fell below the call frame. The card always scales to fit, signature included.
- **A note over the words.** Her hover notes sat bottom-left, over the testimonial caption. A note about a picture sits just above that picture.
- **The wrong piano.** The clubroom's "旧立式钢琴" was drawn with a grand-piano lid. An object the text names must look like what the text says.
- **A real part pasted on.** Found in the seventh v3 review: the real eyes were clipped to the drawn iris, so the drawn whites showed round them and the edge was hard. An intrusion must replace the whole drawn part, out to its outline, with a soft edge, the same grain and the same light as the frame around it.
- **A reveal too small to read.** The real hands were a 4-second flicker in a 30 % inset. A reveal takes over the frame for long enough to look at, and it moves, one frame per note she plays.
- **An ending the player only watches.** The 不像 release was one held note after the students had already come back. Each student now comes back on a note the player plays.
- **Copying before asking.** Notes shown before the style question dropped full stops on a guess from the sign-up form, while the lesson chat kept them. She only uses what she has asked about.
- **One call, two windows.** Both tabs ran the same lesson. The older window now hangs up ("通话已在另一个窗口接听"), and she mentions it in the new one.
- **A generation error read as a detail.** N. had three empty cuffs in the turned front row. Count the limbs in every figure image.
- **A swap that jumps.** S.'s and N.'s "after" portraits must be the same picture as the "before" with only the stolen part taken out; otherwise the change reads as a different photo, not as a loss.
- **Homework that points somewhere else.** The user followed "S同学的录音（周二那一栏）" to the timetable, where S.'s slot shows the coming Tuesday, and then searched the recordings for a date that hadn't happened yet. Homework names the section it means (上课录音) and links straight to it, and the rows it asks about are tagged 作业.
- **A clue that reads as a bug.** The user clicked one recording and every identical take on the page lit up, across S.'s, N.'s and Y.'s rows, so it looked as if several tracks were playing at once. One click plays one recording. The sameness shows in the identical waveforms and notes, which the player can compare at their own pace.
- **Copies where a person would vary.** S.'s early takes were identical note for note every week, which read as copy and paste. A person's takes differ a little each time; only hers are identical.
- **A whole scene in the wrong medium.** The user scored this run 50/100. The recital's front row was three photographed women, both from behind and turned round, so the final scene read as entirely photorealistic instead of as a drawn world with one wrong thing in it; and only Y.'s face was blank. It was rebuilt drawn, matching their portraits, with all three faces blank and white when they turn. The night window on the home page had the same fault (three photographed girls with whole faces) and now shows the same drawn girls with the same blank white faces, so the motif is set up there and paid off in the hall. A realistic element must be a small intrusion into a drawn scene, never the scene itself.
- **A scare that builds visually.** In L3 the real eyes came with a slow push-in, then she lunged at the lens, her eye filling the frame, before the piano cluster. Both told the player what was coming and blunted it. Now the frame never moves; the slam comes out of silence and ends the sequence on the spot, with a cut back to her drawn face. Real parts appear on a still frame everywhere: the L1 smile, the L3 stare and duet, and the recital.
- **A camera move that warns.** The zoom before her smile in L1, and the push-in on S.'s and N.'s portraits as their parts went, told the player something was coming. A change happens first, as a cut, with no zoom or fade before it; the camera may only creep in afterwards. The recital now reveals her real face first and then zooms.
- **A patch that shows.** The L1 real mouth carried a wide band of photographed skin, lighter than her drawn face and pulled to the left. A real part is cut to the part itself (lips and teeth), centred on it, and placed on her own drawn skin.
- **She tells you she's creepy.** She never explains herself, never names herself and never describes her own menace.

## 3. Art

### From the piano site

- **Soft-painted or photoreal art.** The v1 and v2 art was too pretty: it disarmed the player and read as a mood board. The direction now is a flat visual-novel style, with clean lines, flat cel colour, and sprites and backgrounds like DDLC's. Realistic elements appear only where they don't belong: real eyes, real hands, uncanny figures. That contrast is the horror.
- **Static images aren't enough.** Creepy details must move: eyes that track and blink, breathing that stops, small background motion that freezes.
- **Too few images,** with the same handful swapped back and forth. Images should evolve across revisits, not just swap.
- **Photo eyes that bring photo skin with them.** In the v3 review the real-eye inserts showed real eyelid skin and a rim of the drawn green iris. A real eye must sit inside the drawn lid line: draw the white of the eye procedurally and use only a clean iris disc.
- **A real part that doesn't line up.** Real mouths and hands are cut from edits of the same frame, aligned to within a pixel, never pasted in from a different photo.
- **"Gone" that can't be seen.** In generated versions, Y.'s portrait with her eyes taken kept hiding the absence behind her fringe. The absence must be unmissable at the size the page shows it. The testimonial portraits were also too small (92 px circles) to see it.
- **"Realistic" figures drawn as ghosts.** The window figures were faint drawn silhouettes, but the intrusion only works when they are photographs. They now fade in only after the player has looked at the picture for a while.
- **A peak the camera can't show.** The L3 zoom cropped out the clock whose stopping was the whole point, and the lean was a crossfade nobody noticed. Frame what the scene is about (the zoom keeps the clock in shot), and make the scare a movement, a fast push, not a fade.
- **A mouth too close to the drawing.** Closed real lips the same shape as the drawn smile read as nothing. The real mouth now shows teeth.
- **The layout hid her.** While the player played, the piano and score pushed the video off-screen. She must always be in view while the player plays.

### From Momo

- **Art that contradicts its own caption.** The About page says her emotes are 「自己画的，画得一般」, but they were professional chibi art. A fan piece gave her glasses she doesn't have, because stray underdrawing read as frames at card size. The d1024 thumbnail was a clear sunset under a comment saying 「又下雨了」, and the night windows read as starry skies. Check every picture against the line that describes it and against the character docs (she has no glasses; it rains in every replay), at the size the page shows it.
- **One generator's hand on many people.** Seven fans' art all looked like the same image model, and two pieces read as generic lo-fi AI anime. Each fan gets their own skill, medium and circumstance: a child-like crayon drawing, a ballpoint doodle in an exercise book, a finger doodle on a phone, a printed sticker photographed on a laptop, a careful gouache. Model drawings of "amateur" work stay too tidy, so roughen them by hand (warping, shaky lines, uneven framing) and judge them at real size.
- **A matched icon set for strangers.** Every member had a bespoke flat pun icon in the site's house style (a soda for 橘子汽水, a plane for 夜航), while the player can only pick from six presets. Real members upload odd pictures or keep the default.
- **A corrupted version that changes more than what went wrong.** An image-model edit of a fan drawing redraws the whole picture slightly differently, so the hover swap jumps everywhere. Only the masked eyes and the one wrong detail may change: composite the edit back onto the untouched original with a soft mask. The model also kept a sleeping girl's eye shut twice under a mask; that one was painted by hand.
- **A hard cut where there is no edge.** A face or hand cut flat on a side that no page element covers reads as a severed part. Only the side that sits against a real edge, such as the top of a panel or the player's border, is cut straight; every other side ends in her own silhouette or fades out.
- **3D physics making its own scare.** Heavier hair gravity on the 64° head tilt parted the fringe and showed a bald white patch that read as a render bug. Keep the model's own hair settings. The wrongness must be the one we chose, the tilt, not an artefact.
- **Stock ghost shapes.** For the horror library, the image model drifted towards a long-haired woman in a white dress walking at the camera (corridor CCTV, ceiling camera, car park) and towards translucent see-through figures. Both read as quotations from horror films, not as something in an ordinary place. Figures wear ordinary clothes, are solid, stand still, and are small or half-hidden.
- **A glance that flirts.** "A student turns round and looks at the camera" came back as a pretty over-the-shoulder glance, which reads as posed or flirty. One stranger turning is weak; what lands is the whole room turning round at once, as in the lecture-hall avatar.
- **Too close reads as a prank.** The figure with a towel over its head pointing at the lens from close up read as a dorm prank. The same figure small in a dark corner holds.
- **A rotated render is not an upside-down head.** Turning a peek render 180° leaves the hair running up along the face, so it reads as a flipped image rather than as her hanging from above. A29 needs a stage render with the hair falling past the crown.
- **Comic and staged, even when small.** After the user called the art 「粗糙…甚至有点搞笑」, an audit found that the towel-over-the-head figure (A06) still read as a bedsheet ghost in its dark corner, so it is now a girl facing the corner. A strip of real eyes pasted across the mascot read as a meme; the eyes now look out through two cut holes. The chair-back face and a western open-mouthed scream (jump_focus) read as horror-film quotations. The target is the look of the film Gonjiam: infrared or phone-light stills, the figure seated or standing still, head bowed, found on the second look.
- **The genre the label promises.** In the same audit, CH03 in the 监控 folder was an eye-level daylight phone photo. Anything filed as CCTV is a high, wide, barrel-distorted frame with an on-screen timestamp; a phone photo is tilted, flash-lit or underexposed.
- **A pretty face as the scare.** Also in that audit, the girl under the duvet (今晚别蒙头睡) read as a selfie. When a face is the scare, it is grey, still and half-hidden, with the duvet edge over the mouth, and it stares.
- **Sized for the thumbnail, shown zoomed.** The hanky "caught" flash zooms chairface 2.7× onto the head, so a 1024 px image was upscaled 3×. Measure every image at the largest size its animation reaches (the scratchpad display map; art/audit/measure.py). The fx eye canvas is fixed at 1200×500 and drawn at 1.2–2× the viewport, so it stays soft whatever the file size.
- **A daylight window that darkens.** A dark figure reflected in glass can only take away reflected light, so by day it barely shows. When the day reflection was kept stronger than about 15 % darker, it read as a translucent grey ghost pasted on the sky. The night version is a solid dark shape against the lit room's reflection.
- **A creep that the lamp-off picture undoes.** The creep plates (the curtain held open, the face in the curtain) aren't in room_<L>_out.jpg, so when her lamp goes out the room quietly repairs itself. Every plate variant needs a lamp-off twin, or the lamp-off beat has to stay off once the room has changed.
- **A drawn intruder is part of the drawing.** The creep corner girl and the curtain face were anime figures, and the curtain one was translucent, so the room simply had another drawn character in it. Whatever intrudes on the drawn room is a photographed person: solid, lit like the plate, behind whatever stands in front of her (cut behind the book stack and the desk line, inside the curtain gap), and casting a faint shadow on the wall. She is never translucent and never ends in a fade where nothing hides her.
- **A stock ghost hidden in the dark.** The figure in the doorway looked like empty darkness at normal brightness, but brightened by 2.5 stops it was the long-haired woman in a pale dress. Phones at full brightness and HDR screens show that, so judge every dark image brightened too.
- **The same person in every frame.** Fixing one frame of a sequence, for example changing a white dress to a grey hoodie, leaves the earlier frame (the doorway figure) showing someone else. Redo every frame she appears in, in the same clothes and hair.
- **A drawn eye at scare size.** peek_side, used for the climax reflection at 52 % of the viewport and for the quit-button ghost, had a clean anime eye, which reads as the mascot looking at the player. At scare size her drawn face carries a real eye (the real_wrong treatment). A cartoon grin on the scare face (real_tears in 找不同) is comic too, so the mouth is slack and slightly open.
- **A cartoon hand.** The fingers over the player's edge (hand_edge) were a lavender low-poly glove. A hand that comes out of the frame is a real, thin, grey hand with knuckles and nails.
- **Cheap glass and an impossible pounding.** The user, angry at a screenshot: vector crack lines looked cheap (「玻璃破的纹路还是很廉价」), and giant hands slamming the lens while she sat back at her desk at normal size read as abstract. Glass uses photographed cracks, a different texture for every impact: a chipped crater, a radial web, rings, long runners, a bright edge beside a dark refraction line, never a uniform line. The hands are opaque skin lit like her room (cold screen light, blanched fingertips, the wrist fading into the dark) and match her face in scale, because she is right behind the glass with her face filling the frame.
- **A scare cut-out lit like scenery.** In the 3D focus corridor, peek_side as a lit billboard at the far corner of a 320×240 PS1-style frame came out as a dark blob with no eye. A cut-out that is the scare is drawn unlit, keeping its own photographic light with only the fog over it, at a size where the eye is still several pixels across when it lands. The photo figure's straight left cut stands against a real wall, never in the middle of the corridor; the 2D rule about cut edges still holds in 3D.
- **A whole figure that stays lit or fades in and out reads as comic, so figures appear only as silhouettes on lightning frames.** The user: 「戴着兜帽的长发人在背景里突然显现又消失，太搞笑了，就跟嘉豪一样」. The baked figures of her in the room (in the corner, at the window, in the curtain, behind the chair, in the crowd) stood fully lit for about 3 s, in a T-shirt with black eye sockets, and popped in and out, so they read as a meme cameo. Now they are never drawn between flashes, not even faintly. They show only on the lightning frames (about 0.1–0.25 s, following the flash curve) as a pure black cut-out: an outline and hanging hair, with a thin cold rim on the window side, and no face, no sockets and no colour of clothing. The crack of thunder lands on the same frame. After each flash a figure is either gone or one place closer, never in the same place twice. A beat that wants a figure makes its own flash; if it can't, it gets no figure.
- **A ghost never wears current casual clothes, because a hoodie reads as a meme.** In the day-868 replay, the grey-hoodie woman behind 小林 struck the user as 「像嘉豪，搞笑」, and the user chose 「只露半张脸」. A figure in a hoodie, a hood or any current casual wear reads as the trending meme, not as her. This overrides the earlier "ordinary clothes" fix: swapping the white dress for a hoodie made it worse. A photographed apparition shows no clothing and no body at all: either a strand of wet hair and one real eye in a black gap, or half a grey-white face whose other half is cut off by a real edge (a door jamb, his head) or goes into the dark. Below the cheek there is only black, even brightened by 2.5 stops. The eye follows the eye_stare standard: wide, dull, a dark iris, the catchlight removed, a faint red lower rim. Across a sequence it is the same eye and the same hair, one place closer each frame, from deep in the doorway to the jamb beside his head. No white dress and no Sadako costume either.

## 4. Interaction and horror design

### From the piano site

- **No horror at all is a failure,** however polished or accurate everything around it is. "No cheap horror" never meant "no scares". Avoid random glitches, flicker, static and unearned jump scares. What we want is scares the story has earned, and normality that breaks down in an uncanny way on revisits and on second looks, as on the reference rental site. A single jump scare on its own is "pretty basic".
- **Piano as a chore.** Long playing with nothing at stake "wasted a good chunk of my life". Copying her playing is good, but every piano moment must carry horror or a meaningful choice, and total piano time stays small, under about 4 minutes.
- **Cryptic mechanics.** The rest choice at bar 75 was so subtle that the player couldn't tell what it meant. Every choice must be legible at the moment it is made.
- **Invisible mimicry.** "She is learning you" lived only in timing data and was never shown. Her copying the player must be visible and audible: the player's words, habits and stumbles coming out of her.
- **Slideshow endings.** In v1 the climax was the player watching images to music. The player must act all the way through.
- **Exploration that doesn't lead anywhere.** The reference site guides the player page by page and puts evidence where people skim. Ours must give a reason to open the next page and to revisit old ones.

### From Momo

- **A chat line that lands on a silent change.** The S3 croak line 「什么声音」 fired two seconds after a background figure appeared, so chat seemed to react to the figure. The room's silent changes get no chat, and unrelated scripted lines wait until a creep or a figure has passed.
- **The question box.** The anonymous questions, her short text replies and the unread dot all stay in the room. The player can forward one of her replies to a regular as evidence. What she refuses to answer is set out in [act 1](storyline/act-1-warmth-and-rules.md).
- **Evidence.** A regular can check the exact wording of a forwarded reply. Never put a solution into a placeholder, and never invent an admission inside a forwarded answer.
- **Chain-post copy counts helpers.** 转发 lines say 「转发给三个人」, never 「两个人」 or 「一起」. The regulars forward her 符 without a word, except 小满's 「转了」. Nobody laughs at it, explains it or asks why.
- **One-frame flashes are a deliberate exception to section 10.** The 牌位, 纸钱 and 头七 flashes last one frame because the user asked for them to be "very subtle and easy to miss". They are background texture, not anomalies the story points at. Chat never reacts to them, and no scripted beat may depend on the player having seen one. Anything the plot needs the player to see still follows the holds in section 10.
- **A share feature that did nothing.** The platform had no 分享 button, yet sharing the stream is the first thing a real viewer looks for. The info bar now has 「分享」. It copies the link (from S2, the 转发保平安 text plus the link) and shows the toast 「链接已复制」. It sends nothing anywhere: no navigator.share and no app intents.
- **Settings copy that spoils a hidden page.** The 清除本站观看记录 confirmation said 「图鉴不会被清除。」, and the privacy page named the 图鉴 and its page, so the player learned that a hidden album exists before finding it. The confirmation no longer mentions it. The privacy page still discloses the extra cookie, because that disclosure is required, but in neutral words (「收集记录」, removable in the browser's cookie settings) that name no page.
- **A refusal that was never shown.** The share invite showed two buttons, both labelled 「查看」. Giving the player no choice was deliberate, but shown only as its end state it read as a copy-and-paste bug. The invite now offers 「忽略」 and 「查看」. The moment the pointer, a tap or keyboard focus reaches 「忽略」, a pencil line strikes it through with an eraser rasp on the same frame, and it becomes 「查看」. The change has to happen while the player is looking at it.

## 5. Meta (piano site)

- **Too subtle.** The tab title changed to "（休止）" when the player left. Use "别走好吗？" instead (in English, "Please don't go?").
- **Too sparse overall.** The user wanted a few deliberate moments that show she is aware of the player beyond the page. Each is used once, in her teacherly voice, and uses only true browser data: leaving the tab, the cursor heading for the close button, the computer sleeping, a second tab, low battery, a late local time, and when the player left last time.
- **Avoid** fake omniscience ("I can see you") and anything that sends the player's data off the device.

## 6. Tone (piano site, after the user played the v4 build)

- **A rescue ending.** In 不像, S, N and Y came back online one by one and said thank-you lines (你弹得真好哈哈, 是我自己的手了, 谢谢你; all counterexamples), and she let the player hang up. The user asked: "Why are you turning this into some heartwarming story?" Nothing she took comes back: no thanks, no release, no good ending.
- **Comical, not scary.** The user said: "It's not scary at all. It's almost comical." and "It just wasted a lot of my time." Which moments read as comical has not yet been confirmed with the user; log them here when known.

## 7. Sound

- **A track that stops mid-chord.** Most rendered tracks ended with the last chord still ringing at about −45 dB and then cut to silence. That reads as a broken file, not as a song ending. Every track lets its last chord ring out and then fades to true silence.
- **A loop you can hear.** A rain or room loop with a jump at its seam tells the player it is a recording. At each loop's seam, the jump in level and the change in spectrum must be smaller than the file's own moment-to-moment variation.
- **Two sounds for one action.** Her typing sound comes from one source only, the stage's key ticks, which follow her hands. A second, separate typing loop on top doubled it.
- **A spare syllable after her name call.** CosyVoice3 sometimes adds a syllable or babble after a short name (「阿北哇哇妈」「阿伯 爸」「小雨啊」), especially with the `[breath]` tag or ARPAbet tokens. Once is enough to turn the climax into a glitch. The TTS service draws 3 candidates, rejects any with a pause followed by a second burst, and cuts everything after a 0.35 s pause; `[breath]` and ARPAbet are not used.
- **A voice line that never plays.** Some seeds return 0.1 s of nothing for a two-character line. The service scores the length against the number of syllables and never ships those. If the service is down, the page plays the fallback clip rather than staying silent.
- **A name read in the wrong tones.** Toneless pinyin nicknames read as first-tone pinyin (`xiaoyu` → 校約) sound like a machine reading a username, so they are mapped to ordinary name characters (小雨) first.
- **A sound that lands before its image, or without it.** A hiccup sound fired on the click while the photo was still loading over the slow proxy, and often the photo never showed before the player went back. fx.hit landed after 350 ms with an image that had not been decoded. Footsteps came from the left while the figure stood in the doorway on the right of the photo. The rule: decode every image before it lands (`WW.fx.preload` / `img.decode()` on the element itself), and show it and start its sound in the same requestAnimationFrame (`WW.fx.showWithSound`). While it loads, hold the frame (a black viewer and silence) rather than letting either the picture or the sound go early. A spatial sound comes from the image's side.
- **Short TTS fragments.** Two- and three-character lines such as 「回来」 or 「不听话」 come out mispronounced. Every line her TTS speaks is a complete, natural phrase of about five characters or more, usually with the name and a sentence-final particle (「你怎么这么不听话呀」, 「我知道你听得见的 {名字}」). A list of names, as in the mute roll call, is one long line with commas between the names, not one clip per name. The machine voice (A.mech) is exempt.
- **Captions for a voice that is already heard.** The user: 「不需要 AI 字幕」. The voices of the mute mutter play through the mute, so the 「AI字幕」 strip with corrupted captions over them was redundant and read as interface chrome. AI captions show only while her voice really cannot be heard, that is, before sound has been unlocked; aicap.js trusts audio.js's `p.audible`.
- **A loop of the same few lines.** The user: 「开始固定是 你听得见吗 我听得见你 就那几句话 来回就讲」. A fixed opening line and short pools sound like a recording on repeat, not a person. Every repeating voice layer draws from a pool of 15 or more lines dealt like a shuffled deck: no repeats until the deck is used up, no fixed first line, and the position in the deck kept across repeats within the run. Several voices overlap from the start, each with its own pitch, pace and position.

## 8. Livestream copy and cast

These come from an independent review of the livestream copy, which scored it 73, and from the user's play logs.

- **Numbers formatted by code.** `toLocaleString('en-US')` produced 「第 1,031 天」. Chinese sites write 「第1031天」, counts as 1204 or 「1.2万」, and follower counts as 「1.2万粉丝」 (粉丝, not 关注, and no space).
- **The frame speaking over the fiction.** The privacy page said the player's text is sent 「用来生成主播的回复」. Disclose what is sent and kept, but don't announce, on a page that belongs to the fiction, that she is generated.
- **The site calling her 「她」.** Her own site says 寞寞 (「寞寞会在直播里回答」, 「关于寞寞」), never 她.
- **A habit on the wrong person.** The pinned message and toasts used 「～」, which her current voice never types. Each person keeps their own habits, and the dead keep theirs in their own replays. Check every line against that person's card, interface strings included.
- **Contradicting the planted facts.** The 24-hour stream, an intended clue, sat next to 「开播啦」 and 「下播」. 小满 spent a week on one paper and then did a whole paper in 94 minutes. 芝士焗饭, a third-year, did 高数 homework. Keep one timeline per person and check it across the scrollback, the VODs, the line pools and the live model.
- **The live model inventing facts.** It gave her clock as 「快十一点了」 at 21:09 and made problem 17 a 数列 question. Give the model the facts (the time, problem 17, the playlist, what the room can do) and tell it to say what it knows or to deflect, never to invent.
- **Assistant reflexes.** 「不客气」 and 「课设我帮你看？」. She is a likeable homebody, not a helper. These are blocked in code.
- **Regulars acting as tutorial characters.** Four or five welcomes inside 6 seconds, 小满 greeting twice, 芝士焗饭 pushing the question box three times, and 「回放里有个跟你同名的w」 before the player had opened any replay: all of this announced the plot. Allow at most one or two welcomes, and at most one gentle nudge per feature, late, without the reveal.
- **Unusual punctuation in danmaku.** Nobody types an em dash in chat, as in 「她是不是——」. Fixing a typo with 「*满」 is an English-language convention; Chinese chatters resend the word or let it go.
- **The same person with different punctuation.** 芝士焗饭 used full-width commas in one file and half-width in another, and six of his VOD comments opened with the same 「考古,」. Pick one style per person and vary repeated openings.
- **Chat lines written like essays.** The user: 「新加的很多话里面用了太多逗号，正常中文不会这种表达，尤其是口语化的」. The lines flagged were 「17题，换元换完上下限老忘了改，算了三遍三遍都不一样」, 「回来了，在楼道里站了一会儿，雨好大」 and 「我出门了，楼道的灯又坏了」. The problem was clauses strung together the way an essay strings them, not the commas themselves; the first line also recites her props, see section 14. The fix is not fewer commas, shorter lines or spaces instead of commas, but natural sentences, as set out in sections 2 and 3 of the writing standard. Spaces between clauses appear only in era-C VOD text, where they are 阿柚's habit and a clue in her day-655 replay, and in maths expressions such as 「f(x) 在 [0,+∞) 上连续」.
- **Words with a commercial or sexual second meaning in her mouth.** She greeted a returning viewer with 「来过？那算熟客了」; the player answered 「你是妓女吗? 我就是熟客?」, and she said nothing. She never says 熟客, 客人, 老板, 接客, 服务, 包夜 or 上钟. To a returning viewer she says 「老观众了」 or 「你又来啦」. Her replies containing these words are blocked in code (llm.HER_DOUBLE). An insult or harassment line must never be met with silence either: the reply call returns an insult verdict, and the offence ladder, which Monet records, moves up.
- **Pacing that spends the plot early.** The cut, the nudges and the same-name hint all landed in the first 3 minutes, and the ending came at 8 minutes. The design is 12 minutes long, which gives her normal voice time to earn the wrongness.

## 9. Premise and motive

- **A scare that lands only in the story.** "The viewer gets absorbed or replaced" never touches the real person, who is still sitting there watching. Every scare must land on the real player now: their room, what is behind them, their screen, their input, their ears.
- **A mechanic with no in-world reason.** The bleeding eye for fake names, the ban for trolling and the regulars who stay despite the danger all read as arbitrary until a central motive explains them. Check every new detail against the motives in [act 0](storyline/act-0-cast-and-motives.md).
- **A model writing a replay.** Replays are records. Writing them live with a model makes them drift and contradict what has been established, so they are written in advance.

## 10. Holds and lead-ins

- **Anomalies too short to notice.** The player is usually reading chat, so a 3 s freeze, a 2 s stare or a 0.1 s flash is over before they look up (「我还在看聊天框呢，结果一个动作就做完了」, 「闪屏时间太短了，图片都看不清」). Hold each anomaly until chat has pointed at it, plus several seconds: stares last 8 s or more, hint images about 1 s. Chat reactions land during the anomaly, not after it. Video beats wait until the player has stopped typing.
- **A payoff with no lead-in.** The chicken meme played before she had picked up the phone and scrolled, and there was no view of the phone screen (「没有拿起手机刷手机的动作就开始鸡叫了」). Every payoff needs its visible setup first: she picks up the phone and scrolls, the screen is cast, she stops on the video, and then it plays.
- **No time to settle in.** The meme came before the player knew the room (「我还没有熟悉呢」). The first minutes after 在吗 are ordinary stream talk with the regulars and her questions, before the first big beat.
- **Background chatter cutting into a beat.** An idle 「主播17题有进展没」 right after the phone dropped broke the silence. Background chatter pauses for the length of a set piece.
- **A beat landing inside another set piece.** The automatic switch to the hand camera in S3 (「主播切换到了手部机位」 plus the name in the margin) fired in the middle of the mute mutter, because the chain of beats only waited for the player to be watching. Scripted beats that move the camera or post a notice also wait until the mute sequence is over (volume.js busy: the mutter, the hand, the hard silence) plus a few seconds. If the player stays muted for two minutes, the beat runs anyway.

## 11. The platform and its interface

- **Instant reactions read as scripted.** Comments that arrived less than a second after a photo or popup felt pre-written (「一发出弹窗或者照片，一秒不到就跟回复给我感觉就像是预设好的」). Viewer lines wait at least 1.6 s after what they react to, longer for long lines, and danmaku waits 1–2 s. Only deliberate hits (`urgent`, `now` or `peak`) skip the wait.
- **No room left for the scare.** The replay window covered almost the whole live player, so she had nowhere to lean out and stare from (「侧边留给主播探头直勾勾看过来的空间太少」). On desktop, large windows stay 720–880 px wide and sit to the right, leaving her head and a wide strip of video visible. The replay window is the exception; see below.
- **All-black eyes read as comic.** Use real-eye, tilted-head or bleeding-eye stills. Black eyes are for safe mode only.
- **One-way social features.** Others could 拍一拍 and @ the player, but the player couldn't do either back (「只许别人拍一拍我们，不许我们拍一拍别人」). Every interaction the room uses on the player must also be available to the player.
- **A dead mini window.** On other pages the mini window only showed the video (「小窗下也没有交互」). She and the chat still reach the player there, through captions, notifications and reactions to what the player hovers over.
- **The interface explaining the mechanic.** The gift popover said 「每看5分钟送你一杯」 and 「再看{m}分钟就有一杯」 (「热可可的任务直接写在上面不好」). Show availability rather than describing it: a progress ring, a count badge, a single pulse. Never write what a gift or redeemable item will make her do; the player finds that out.
- **Rewards that change nothing.** Points built up too slowly to spend, and following did nothing (「玩家玩完了都不至于，然后关注又有什么用」). Every point source, redeemable item, gift and follow gets an immediate visible response from her, and that response gets worse as the story progresses.
- **A control that rebuilds under the cursor.** The gift popover redrew every second and swallowed the click on 送出. Live counters update in place. Never replace a button the player may be pressing.
- **Facts on one card that contradict each other.** A regular's card said 「加入时间 9月4日」 above 「观看时长 1031天」. An impossible pair reads as a bug, not as eerie. Eerie numbers must be true to the rest of the world: the regulars joined on day 1 (小满 on day 5), so the 1031 days, the 第412天 replay and 「最后离开 从未」 all line up.
- **Her whole face visible beside the replay.** The replay window sat to the right and left her entire face in view, so she had no reason to lean out. The user asked three times: 「回放的边界理应放到红线处，方便她探头出来看」. The replay now covers the live player except for one clear strip: the left 7 % on desktop (at least 64 px; at this width only one eye shows, while 16 % read as cute) and the top 25 % on a phone. Nothing dims or blurs the strip. She tilts her head into it and stares until the replay closes (ending-v2 §6.1).
- **Platform chrome stepping on itself.** Danmaku ran over the LIVE title, the mic chip and the 今日心愿 box, and a 「?」 was cut off at the top edge. On a phone the cookie notice sat over the 在吗 chip and swallowed the tap, and the points toast covered the input. Danmaku lanes now start below the top row and skip the wish box and the sticky note, except in a flood, which is meant to cover everything. On a phone, toasts and in-page notices come down from under the player. The cookie notice goes away on any tap or key, and only its button catches taps. Nothing may cover the input, the quick replies or the gift row.
- **Restored chat replaying old events.** After a refresh the restored chat showed 「已被移出直播间」 again, as if it had just happened. Restored history leaves out system lines (kicks, joins) and ends with a 「以上是之前的记录」 divider.
- **Replay chat on a loop.** A four-hour replay had the same line 40 times and 「嗯」 more than 20 times. In one replay no line appears more than twice, and lines like 「嗯」 appear at most three times in total. The remaining lines are spread over the whole length, so chat goes sparse but never silent.
- **Times that don't match the player's clock.** At 2 p.m. the end card said 「晚上九点 · 晚自习」 (which evening?), and the playlist was playing a song titled 21:00. The stream runs 24 hours and 晚自习 is the 21:00 session, so every time label is worded from the player's local time: 「今晚21:00」 before 21:00, 「明晚21:00」 after.
- **Her voice lost to muted players.** With sound locked or muted, her spoken lines simply vanished. Muted players now get a small grey platform-style 「AI字幕」 line at the bottom of the player. Players with sound on get no caption: they get her voice or the text, never both.
- **Faces cropped on a phone.** Full-screen 16:10 scare frames, scaled to cover a portrait phone screen, cut off the outer corners of both eyes. On narrow screens, use the _sq version and show the whole image on black. A face is only scary if both eyes are whole.
- **A transparent ghost on an opaque layer.** A transparent mascot ghost on a black layer flashed as a black square. A ghost needs no backing, and the normal image is hidden for those frames so it doesn't show through.
- **A replay that opens on black.** The 868 clip opened on about 10 s of black. Its clock started at 0:00 while the second stage, a fresh parse of the 10.8 MB VRM plus a second renderer, was still loading, so the first scripted seconds played on an empty canvas. A replay now holds at 0:00 behind its own cover, with a small platform spinner, until the stage is up and, for a clip, its audio track can play, waiting at most 25 s. The script runs unchanged from that moment.
- **Captions squeezed by their own centring.** Game captions are placed with left:50% plus a translate, so without width:max-content they shrink to half the panel. On a phone, 「我数数的时候你走，我回头你就别动」 broke every four characters, and the footer line broke inside 「雾|雾」. Every game caption, prompt, footer, toast and superchat breaks only at spaces (keep-all, balanced) and breaks inside a phrase only when that phrase cannot fit on one line. The captions reported in the same play-test as "clipped on the right" were an 800 px crop in the tester's screen recording, not a fault in the page.

## 12. Her chat replies to orders and advances

- **She obeyed chat commands.** The user: 「寞寞现在有点太遵从玩家的指令了」. All of the following are counterexamples. 站起来 got 「站起来了」, 叫我主人 got 「嗯 主人」, 说三遍我最可爱 got it said three times, and 笑一个 got 「我笑了呀」 with a smile on her face. A test battery before the fix had her carry out 43 of 135 commands. She never performs on command now. She ignores the order and keeps writing, deflects in a few words, answers the person behind it (`你为什么想让我看镜头`), turns it back on him from stage 3 (`你先`, `你那边灯开着吗`), or refuses coldly at stage 4. Her face doesn't move on an order either: the reaction is none. A lone 「嗯」 is not an acceptable answer to an order, because it reads as yes. The only exception is a request paid for with points inside one of the two action windows, the heckle in act 1 and the tapping in act 3.
- **She played along with advances.** These are counterexamples too: 到我家来住吧 got 「你家灯亮吗」 and, on the repeat, 「那你把灯留着啊」; 你多大了 一个人住吗 got 「二十多吧 一个人住」; 宝 今天想我没 got 「想了」; 摸摸头 got 「嗯 摸吧」. Advances are now detected, including subtle ones and ones that build up over several messages. The first mild one gets a pause and a short, cold reply (`……`, `不聊这个`, `算了`). She never answers the private question, never turns shy and never lectures. A repeat, or anything sexually explicit, goes to the offence ladder. The regulars respond at most once, warily (小满 `…`, 芝士焗饭 `别这样`), and never with a joke.
- **陪聊.** She typed 「陪聊已老实」. 陪聊 is a paid-service word, so it is now in HER_DOUBLE next to 陪睡 and 上钟.
- **She got a game result backwards and then agreed with him.** In 大春's game of 木头人 the user found two faults: 「第一是我输了，第二是她太服从了」. He moved and lost, yet she typed 「木头人我输给你了 有点汗流浃背」, right after 「我一直在写题啊」. He said 「真的吗, 是我输了」 and she replied 「输了就输了 我认」. All of these are counterexamples. The fix has three parts:
  - The page now sends the real result of each game, including how and when it was won or lost. The backend gives her these as fixed facts and drops any line that reverses the winner.
  - A claim from the player is not a fact. She holds to her own version calmly: `你动了`, `是你输了`, `我没说过`, `没答应`.
  - She takes one stance per reply, and makes no meme jokes right after a game or a scare.
- **Memes got a joke back.** Lines such as 「梗小鬼退散」 and 「恶心谁呢」 answered a meme in kind, so the room played along. Now nobody laughs, explains or replies with a meme. Everyone is cold: she brushes it off in one flat line or ignores it, and never repeats it. The regulars don't play along either; they stay cold, or take it uneasily at face value (`你看到什么了`). The model writes these from the persona cards; no fixed lines and no staging (2026-12-17: writing the meme on paper, the room parroting it and her saying it back with his name were all cut as too deliberate).
- **She bantered about stickers in the middle of the S4 sequence.** The user, with a screenshot: 「这里剧情正在推进，还能接梗」. Right after 「寞寞 拍了拍 大春 的肩膀」, the player sent two 摸鱼 stickers. She typed 「我知道」 (the S4 fallback line) and then 「摸鱼摸到这儿来了嘛」.
  - While any scripted sequence is running (a peak, a rescue window, the climax), nothing the player sends gets a casual reply from her, and the same holds for a few seconds after each one ends.
  - At most she stays in the scene. Usually that means silence; from S4 there is now and then a single `…`, `嘘` or `别出声` after the scene ends.
  - How she treats stickers follows the stage. In S1–2 she can answer a sticker lightly. From S3 she never reads it literally, so a reply like "摸鱼摸到这儿来了" is out. From S4 she mostly ignores it or answers `嗯` or `…`.
  - A sticker is never treated as a line of his that can be echoed back. The machine voice once read 「[困]」 aloud during the hush.

## 13. Play-test fixes: scares, games, the 在吗 ladder and the crowd

- **The scare face read as comic.** Her own 3D face stretched into a long-jawed scream, and a stock scream photo from a horror film, both read as funny or borrowed. Jump frames use the house style instead: a grey pencil doodle with one real eye and a thin red tear (see img/collage/emote_mouth_cry.png), or the real-eye photo standard.
- **The bird didn't read as the bird.** A dark photo of a tree read as a crow, so the "chicken" punchline never landed. Whatever the caption names must be obvious in the first frame.
- **The caption spoiled the scare.** 「这只鸡会说话（第二遍有彩蛋）」 announced the twist. Clickbait titles stay plausible and never hint at the anomaly.
- **The rig hung with her arms out.** Holding the stage loop for a scare effect froze the phone-drop pose for several seconds. Scare overlays must not stop her body; any pose that is mid-motion keeps moving.
- **A system label in the middle of the picture.** 「画面追踪丢失」 sat in the centre of the scare and read as an error message. It was removed.
- **Chatter came back too soon.** Ordinary small talk resumed seconds after a big scare. After a peak, only reaction lines are heard (「？？？」「最后那一声不是鸡吧」「别说了」), and ordinary chatter stays off for 20 s or more.
- **A game that is never offered.** 找不同 existed but the director never started it, and 笔仙 is night-only, so daytime players got no S3 game. In daytime 找不同 takes that slot.
- **The pen never answered, and outlasting it counted as a win.** 笔仙 now answers: 在, 1031, 是 or 否, the numbers from the story, and on the third question the nib points at the player. When time runs out it is not a win: the pen won't leave, circles 在 in ink and points at the player.
- **The 在吗 flood didn't fill the chat, and the popups replaced each other.** The flood ends with the chat column full. Popups pile up as separate cards, each with its own sound. A kick never lands on a blank page: if the browser won't close the tab, the page stays black with the struck-through notice and a small 「重新进入」.
- **A cocoa gift interrupted the 在吗 ladder.** No gifts or regulars' chatter land during a ladder or a kick.
- **Something the player didn't do was put under his name.** 「{名字} 送出热可可×1」 appeared without the player doing anything. Nothing the player didn't do is ever attributed to him. The S4 phantom gift now comes from the 在吗 account.
- **One name signed every crowd line,** and two crowd lines differed by a single character (「二十秒还没动」 and 「二十秒还不动」). When there are few real names, generated nicknames are mixed in, and the same name never signs two lines in a row. Lines that differ by one edit count as duplicates.

## 14. Spaces for commas, reciting props, and the tutor voice

- **Swapping commas for spaces does not make spoken Chinese.** The user flagged 「数一先啃真题 别贪多」, 「题卡着呢 不跳」, 「行 就比划两下」 and 「太空步 我试试」 (all counterexamples) with a screenshot and the comment 「这些其实把逗号换成了空格, 仍然不符合中文文法」. Turning `，` into an ASCII space keeps the stiff two-part shape underneath (an echo or lead-in, then a conclusion or lesson), breaks the grammar, and collides with the space habit that is a clue in 阿柚's day-655 replay. How to punctuate a chat line and how long to make it is set out in section 3 of [the writing standard](chinese-writing.md): one sentence said in one go, a comma where the sentence pauses, or the person's own pause mark (芝士焗饭's 「...」, the ～ of era B), two messages when there are two separate thoughts, and a length that follows what there is to say. The final 。 is usually left off; 27's lone 。 is his habit, not punctuation. Reference examples: `我不跳这个`; `刚在楼道站了一会儿`; `那我起来随便比划两下啊`; `我起来试试看滑得像不像`; `我这边也在下，窗户没关严`; `早八不用去了，留下来陪我`; and as two messages, `他考上研之后就没来过了` followed by `号还一直挂在列表里`.
- **Don't echo the viewer's word before answering.** `太空步，我试试` and `科目三，行吧` are counterexamples.
- **Reciting props, and the study-coach voice.** The user: 「有些地方有些着相, 比如"题卡着呢", "换元", 很 AI 味」. When the default persona cards for each stage name specific props (第3套第17题, 定积分换元, 热可可, 等外卖), the model brings them up on unrelated turns to prove the persona, as in 题卡着呢, and starts lecturing viewers like a tutor, as in 数一先啃真题，别贪多. The fix has two parts:
  - The default stage cards leave out the problem-17 keywords (第17题, 定积分, 换元) and forbid her to use homework as an excuse when she turns down a request: `跳个极乐净土` gets `我不跳这个`, and `加个微信呗` gets `不加私人的`. The details of problem 17 are given to the model only when the player explicitly asks what problem she is working on.
  - She is a likeable homebody and a peer, on an equal footing with the player, who keeps a late-night study stream running, never a tutor or a study-advice blogger. Advice such as 先啃真题, 别贪多, 打牢基础 and 慢慢拆开算 is forbidden in prompts and blocked in code.

---

## Implementation notes

- After any change to Chinese text, rerun `python3 tools/zhfonts.py` from the project root.
- Section 14: both the backend (`clean_v6_line`, `ChineseSurfaceLinter`, `llm.chat_punct`) and the frontend (`chat.chatty`, `perks.tidy`) keep grammatical `，` and repair stray spaces between Chinese characters instead of turning commas into spaces.
- Her TTS lines in `site/js/volume.js` separate the name with a space (`我知道你听得见的 {n}`). Sections 7 and 13 quote them as they are in the code.

## Revision log

- 2026-12-07 and earlier, piano site: the v1 review (symmetric triplets, epigrams, her announcing her menace; global skin switches; soft-painted art; slideshow endings); the seven v3 reviews and the user's own review of translated-sounding collocations (section 1.1, most of section 2 and the piano part of section 3); the meta moments in section 5; the user's verdict on the v4 build in section 6.
- 2026-12-08, Momo: art reviews of captions, fan art, member icons, corrupted fan drawings, cut-out edges, 3D hair, and the horror library (stock ghosts, the flirting glance, the prank figure, the rotated render); sound fixes from the music and voice work (track endings, loops, doubled typing, spare syllables, empty voice lines, wrong tones); the independent copy review that scored the livestream copy 73, and the user's complaint about comma-chained chat lines; the 熟客 play log; the premise and motive notes in section 9; holds and lead-ins in section 10; most of the platform feedback in section 11.
- 2026-12-09, Momo: the art audit after the user's 「粗糙…甚至有点搞笑」 and the art content pass; daylight reflections and lamp-off plates; photographed glass and hands; the scare cut-out in the 3D corridor; figures only on lightning frames; no hoodies on ghosts, from the day-868 replay; the croak line over a silent change, chain-post copy, one-frame flashes, the share button, the settings copy and the struck-through 「忽略」; image and sound landing together, longer TTS lines, AI captions only when unheard, shuffled voice pools; beats waiting out the mute sequence; the replay that opened on black and the squeezed captions; everything in sections 12 and 13.
- 2026-12-13: the comma rule in section 8 was refined, and section 14 was added after the user flagged spaces used as commas, prop-reciting and the tutor voice.
- 2026-12-15: the question box and evidence entries in section 4. The whole file was rewritten against [the Chinese writing standard](chinese-writing.md): the rules in sections 1, 8 and 14 that required short lines, fewer commas or a fixed share of one-breath lines now point to the standard; dates and sources moved from the body to this log; the piano-site and Momo entries are marked; counterexamples are labelled. The study-flavoured example 数一真题确实磨人 was dropped from section 14.
- 2026-12-17: memes get a cold response from everyone, written by the model from the persona cards; the meme-on-paper, parrot and name-echo staging and her mimicry of the player were removed.
