# 素材来源

## 滚木 · 树干

[Dead Tree Trunk](https://polyhaven.com/a/dead_tree_trunk)，Rob Tuytel，Poly Haven，[CC0](https://polyhaven.com/license)。使用 1K glTF 的中段网格和原有树皮、法线、粗糙度贴图。沿原始 X 轴从 0.172 米截到 0.667 米，校直并缩放，补上两端的木纹、年轮和开裂，打包为 `motions/fixtures/platform/gunmu-log.glb`。铁箍与短钉由场景生成。

## 音乐

站内所有背景音乐都是为这个站原创的：现在的歌单 8 首和休息曲 2 首（钢琴），两年前的歌单 6 首（木吉他），一年前的歌单 6 首（合成器）。和弦、旋律、曲式都是手写的（`tools/music/songs.py`、`tools/music/songs_era.py`），用下面这些免费音色库渲染（`tools/music/lofi.py`），再做 lo-fi 和老录音处理（`tools/music/export_site.py`）。没有用任何现成的曲子、采样循环或人声。

音色库只提供乐器的声音，曲子本身不受这些许可约束，这里照样注明出处：

| 音色库 | 用在哪 | 许可 | 署名 |
|---|---|---|---|
| Upright Piano KW（FreePats，2022-02-21） | 立式钢琴 | CC0 1.0 | 不需要 |
| Salamander Grand Piano V3（FreePats 的 SF2 版，2020-06-02） | 三角钢琴 | CC BY 3.0 | Alexander Holm，"Salamander Grand Piano" |
| Spanish Classical Guitar（FreePats，2019-06-18） | 尼龙弦吉他 | CC0 1.0 | 不需要 |
| FSS Steel String Guitar（FreePats，2020-05-21） | 钢弦吉他 | GPL，附 FreePats 采样例外条款 | Gary Campion，FreePats 修改 |
| Kalimba（FreePats，2019-07-23） | 卡林巴 | CC0 1.0 | 不需要 |
| GeneralUser GS v2.0.3 | 低音提琴、电贝斯、合成贝斯、鼓组（含刷子和 808）、电钢琴、颤音琴、八音盒、合成器、铺底 | 可自由用于任何音乐创作，私人或商业均可 | S. Christian Collins |

- FreePats：https://freepats.zenvoid.org/
- GeneralUser GS：https://github.com/mrbumpy409/GeneralUser-GS

## 音效和环境声

雨、笔、翻页、杯子、椅子、键盘、雷、台灯的嗡嗡声都是网上找的真实录音，剪过、滤过波、统一过响度，雨和底噪做成了无缝循环。弹幕提示音、礼物提示音、番茄钟铃声，还有手机握持声和电流声，都是用代码合成的（`tools/sound/synth.py`），原创。番茄钟铃声用的是 GeneralUser GS 的八音盒音色（音色库的许可见上面）。

需要署名的（CC BY）：

| 文件 | 原始录音 | 作者 | 许可 |
|---|---|---|---|
| `page_1.mp3` `page_2.mp3` `page_3.mp3` | "Pages being turned"，https://freesound.org/s/444814/ | CUeckermann | CC BY 3.0（https://creativecommons.org/licenses/by/3.0/），已剪辑和滤波 |
| `chair_1.mp3` `chair_2.mp3` | "Sitting on Office Chair.wav"，https://freesound.org/s/595893/ | Anrichcvs | CC BY 4.0（https://creativecommons.org/licenses/by/4.0/），已剪辑和滤波 |
| `drip.mp3` | "Water Drop Single"，https://freesound.org/s/536113/ | EminYILDIRIM | CC BY 4.0，已剪辑和滤波 |
| `faulty_neon_ballast_arc_sputter_loop.mp3`（台灯的嗡嗡声）、`lamp_tungsten_sizzle.mp3`（台灯熄灭前的一下滋啦） | "Buzzing Faulty and Sparking Fluorescent Light"，https://freesound.org/people/iainmccurdy/sounds/737060/ | iainmccurdy | CC BY 4.0（https://creativecommons.org/licenses/by/4.0/），已剪辑和滤波 |
| `pound_glass_1.mp3` `pound_glass_2.mp3`（截图发疯：手掌拍窗） | "Banging against window (Dry)"，https://freesound.org/s/803842/ | OpenNSFW | CC BY 4.0，已剪辑和统一响度 |
| `pound_glass_3..6`、`crack_tick_*`、`crack_spread_*`、`zipper_or_nylon_teeth_zip_*`、`shatter_pane`、`rubber_squeegee_cartoon_slide_squeak`（截图发疯） | freesound 261068、376607、379008、422623、174754、155620、396053 | tompallant、Soundkrampf、13FPanska_Cerny_Jan、Aurelon、sgarrison2127、samueljustice00、EricsSoundschmiede | CC0 1.0，已剪辑和统一响度 |

公共领域（CC0，不需要署名，这里照样注明）：

| 文件 | 原始录音 | 作者 |
|---|---|---|
| `rain_daytime_courtyard_birds_chatter_loop.mp3` | "Indoors_Day_Rainy_01.wav"，https://freesound.org/s/502692/ | MrFossy |
| `hail_patter_on_plastic_skylight_loop.mp3` | "Rain, light on window, interior, winter, 2011.wav"，https://freesound.org/s/577297/ | TRP |
| `rain_gutter.mp3` | "Rain gutter zleb 003.wav"，https://freesound.org/s/652260/ | frenkfurth |
| `saturated_static_crowd_applause_like_loop.mp3` | "rain_18_20_16.wav"（手机录的窗边雨），https://freesound.org/s/205958/ ，叠加合成的握持声和 50 Hz 电流声 | bitkar |
| `heavy_rain_or_hvac_airflow_roar_loop.mp3` | "Roomtone Bedroom Small Quiet"，https://freesound.org/s/427838/ | leonelmail |
| `thunder_1.mp3` | "Distant Thunder Clap_Gentle.wav"，https://freesound.org/s/347562/ | mikala_oidua |
| `thunder_2.mp3` | "Distant Thunder 4"，https://freesound.org/s/581125/ | Fission9 |
| `thunder_3.mp3` | "Distant Thunder"，https://freesound.org/s/361401/ | richwise |
| `mechanical_pencil_writing_voice_at_head.mp3` | "사각사각 필기 소리"（自动铅笔写字），https://freesound.org/s/833488/ | Ban_cheong |
| `pencil_glide_1`–`pencil_glide_6.mp3`（铅笔划纸的一笔一划） | 从上面 `mechanical_pencil_writing_voice_at_head.mp3` 同一段录音里切出的 0.36–0.48 秒，https://freesound.org/s/833488/ | Ban_cheong |
| `keys.mp3` | "quiet typing on laptop computer"，https://freesound.org/s/721033/ | lmz36 |
| `erase_1.mp3` `erase_2.mp3` | "Pencil Eraser Erasing"，https://freesound.org/s/383861/ | （已注销的 Freesound 用户） |
| `cup_down_1.mp3` `cup_down_2.mp3` | "Mug On Table: Setting Down and Picking Up"，https://freesound.org/s/839346/ | haus.the.child |
| `chair_3.mp3` | "Office chair creaking"，https://freesound.org/s/767051/ | ThabzMalik |
| `bed_campfire.mp3` | "Wood fire crackling, near flames"，https://freesound.org/s/779877/ | felix.blume |
| `bed_cafe.mp3` | "Restaurant Atmosphere (crowded)"，https://freesound.org/s/422097/ | felix.blume |
| `public_reading_hall_chatter_kid_shout_loop.mp3` | "Quiet library ambience"，https://freesound.org/s/620683/ | xkeril |

原创（合成）：`ping.mp3`、`gift.mp3`、`bell.mp3`。每个文件的剪辑点、处理参数和测得的响度记在 `data/sfx.json` 里。

## 人声

现场合成的句子（昵称和带玩家数据的话）用 MiniMax speech-2.8-turbo。`audio/voice/` 里的预录台词是本机用 Fun-CosyVoice3-0.5B 合成的。

- 模型：Fun-CosyVoice3-0.5B（FunAudioLLM / 通义实验室），Apache License 2.0，https://github.com/FunAudioLLM/CosyVoice
- 音色：用 MiniMax 的音色设计功能生成的虚拟声音，当作零样本提示音，不是任何真人的录音，也没有克隆任何人。
- 语音服务每次合成几个候选，用 UTMOS22（SpeechMOS，MIT）和 CAM++ 声纹相似度挑一个。挑音色时还用 Whisper large-v3（MIT）核对了读音，这个只在制作时用。网页里都不带。

## 声音 · 新增

这一节只记 新加的声音（`audio/sfx/` 里的下面这些文件、`audio/music/homepage/midi.mp3`、`js/audio.js` 里实时合成的脚步）。处理脚本、用到的 TTS 原始片段和检查用的频谱图在 `art/audio/audio_agent/`（主脚本 `render.py`）。

| 文件 | 来源 | 许可 |
|---|---|---|
| `chicken_phone.mp3` | 网上流传的梗音频「鸡在树上尖叫」（myinstants，用户指定的素材），原声，只做了 70 Hz 高通、轻压缩和统一音量 | 网络梗音频，来源站没有标注许可，本站只做非商用引用 |
| `chicken_broken.mp3` `scream_tail.mp3` | 开头 1.3 秒和上一个完全一样；之后像磁带被拖住：变速降调、抖晃（wow/flutter）、磁带饱和、掉磁和底噪，鸡叫一路往下沉，在爆点（5.86 秒）戛然而止。只有鸡叫：那一下的尖叫是 `scream_hit.mp3`（`WW.audio.scream`），不叠第二声。`scream_tail.mp3` 是 `scream_hit` 那声尖叫（freesound 609973，作者 starnezio，https://freesound.org/s/609973/ ）被切掉的后半段，网页里放到你身后（`WW.audio.screamTail`） | 梗音频同上；尖叫 CC0 1.0；处理部分原创 |
| `pat.mp3` `cloth_drop.mp3` `phone_drop.mp3` `synth_noise_wave_splash_whoosh.mp3` `dialup.mp3` `glitch_burst.mp3` | 全部用代码合成（拍肩、手绢落地、手机掉在桌上、火苗、拨号上网握手、数字撕裂和雪花声），没有用任何录音。拨号声按老式调制解调器的信令写：拨 163、2100 Hz 应答音、V.21 调频、探测音、训练噪声 | 原创 |
| `yq_rustle.mp3` `synth_plastic_bag_crinkle_wash.mp3` `synth_raw_highpass_white_noise_burst.mp3`（赛博阴气 `js/yinqi.js`：纸钱被捻了一下、很轻的烧纸声、一下硬嘶） | 全部用代码合成，没有用任何录音：带通噪声做的细小折纸脆响和纸面摩擦；低通噪声的火舌呼吸加上越来越密又散掉的噼啪小爆点；2 毫秒起、1 毫秒硬切的高通白噪声。脚本 `art/audio/audio_agent/yinqi_build.py` | 原创 |
| `kids_count.mp3` `lpc_static_dry_cough_burst.mp3` `numbers.mp3` | 本机 Fun-CosyVoice3 合成的她的声音（见上一节「人声」）：「一、二、三」升调后叠成几个孩子、推到很远的院子里；「好。」用 LPC 换成气声，做成耳语；「二、六、零、一、三」每个数字只录一次，像磁带拼接那样重复使用，再加短波电台的衰落和杂音。**没有用任何真人录音，也没有任何孩子的录音** | 原创 |
| `audio/music/homepage/midi.mp3` | 本站原创的「下雨的周二」旋律，用 GeneralUser GS（许可见「音乐」一节）的通用 MIDI 音色渲染，故意走音、22 kHz 的廉价声卡音质，72 秒无缝循环 | 原创 |
| 脚步（`WW.audio.steps`） | 网页里实时合成：脚跟和脚掌激起木地板的几个振动模态、袜子摩擦、偶尔的地板吱声，再按位置放进她的房间或你家里（HRTF） | 原创 |
| `key_near.mp3` | 15 下单独的笔记本按键（按下和弹起），取自 freesound 346589「Laptop Keyboard」，作者 bassboybg，https://freesound.org/people/bassboybg/sounds/346589/ ；只做了切段、80 Hz 高通和统一音量 | CC0 1.0 |
| 高潮的心跳和低鸣、回车键落底、身后的呼气、探身时的闷响（`WW.audio.swell` / `sent` / `peek`） | 网页里实时合成。探身时的椅子声用的是本站已有的 `chair_1.mp3`（见上面「音效」） | 原创 |
| 弹幕朗读提示音（`WW.audio.chime`）、音乐的抖晃和削波失真（`music.distort`）、机械声（`WW.audio.mech`，用她自己的 TTS 做调制信号的声码器）、画面错乱时底下的低鸣（`corrupt('stretch')`） | 网页里实时合成 | 原创 |
| 下面这些是真实录音，取代了原来网页里合成的版本（调用方式不变）。来源整理在 `art/audio/sourced/manifest.json`，切段和音量见 `art/audio/audio_agent/sourced_build.py` | | |
| `sting_hit.mp3` `sting_screech.mp3`（刺耳声 `sting`） | freesound 830244「Jumpscare」，作者 IENBA，https://freesound.org/s/830244/ ；freesound 735800「goofy instrument string screech 2」，作者 leochavolla，https://freesound.org/s/735800/ | CC0 1.0 |
| `knock_hit_1`–`knock_hit_10.mp3`（身后的敲门声 `knock`，每一下单独切出来） | freesound 629987「Knocking on Wood Door (1)」Flem0527，https://freesound.org/s/629987/ ；144947 / 144949「Knock_3 / Knock_2」（作者已注销），https://freesound.org/s/144947/ https://freesound.org/s/144949/ ；408590「Two_knocks」miguelab1998，https://freesound.org/s/408590/ | CC0 1.0 |
| `pen_tap_1`–`pen_tap_12.mp3`（她用笔敲桌子 `penTap`，每一下单独切出来） | freesound 596550「Tapping Pencil on Desk - Foley」tothrec2，https://freesound.org/s/596550/ （脚本 `art/audio/audio_agent/pentap_build.py`） | CC0 1.0 |
| `step_real_1`–`step_real_9.mp3`（脚步声 `steps`，单步切出来） | freesound 369837「Footsteps, Wood, Socks, Slow Pace」SpliceSound，https://freesound.org/s/369837/ ；531013「Socks on wood footsteps」Noted451，https://freesound.org/s/531013/ | CC0 1.0 |
| `creak_real_1.mp3` | freesound 270859「Wood Creak 11」，作者 RAGE91，https://freesound.org/s/270859/ | CC BY 3.0（https://creativecommons.org/licenses/by/3.0/） |
| `creak_real_2`–`creak_real_4.mp3` | freesound 590171「Creaking in Room 8」Greg_Surr，https://freesound.org/s/590171/ ；390323「Creaking」Lightnessko，https://freesound.org/s/390323/ | CC0 1.0 |
| `breath_out_1.mp3` `breath_out_2.mp3`（身后慢慢呼出的一口气） | freesound 384992「woman sigh」threadzz，https://freesound.org/s/384992/ ；663651「Woman Exasperated Sigh, Breathe Out」monsterthing，https://freesound.org/s/663651/ | CC0 1.0 |
| `pat.mp3` `cloth_drop.mp3` `phone_drop.mp3` `glitch_burst.mp3`（换成了真实录音，文件名不变） | freesound 513428「Pat cloth」annstory4520，https://freesound.org/s/513428/ ；669674「towel dropped」vestibule-door，https://freesound.org/s/669674/ ；66394「impact」110110010，https://freesound.org/s/66394/ ；332711「Glitch」AmicaSys，https://freesound.org/s/332711/ | CC0 1.0 |
| `glitch_stut_1.mp3` `glitch_stut_2.mp3` `static_drop.mp3`（画面卡顿 `glitch`、撕裂 `corrupt('tear')`） | freesound 834162 JW_Audio「Glitch, One-shot, Stutter」，https://freesound.org/s/834162/ ；881736「Digital Data Corruption Glitch」Qvantor，https://freesound.org/s/881736/ ；881758「Signal Lost」Qvantor，https://freesound.org/s/881758/ | CC0 1.0 |
| `cd_tick.mp3` `theremin_like_wavering_mid_whistle.mp3` `thump_low.mp3` | 一张跳碟 CD 里的一下（freesound 19403「glitchloop4」Notofficial，https://freesound.org/s/19403/ ）；真显像管电视的行频啸叫，降低十倍（693863「CRT TV Whine」Fission9，https://freesound.org/s/693863/ ）；636880「Impact 1b」MathewHenry，https://freesound.org/s/636880/ | CC0 1.0 |
| `ping_soft_1.mp3` `ping_soft_2.mp3`（刷屏时混进去的提示音） | freesound 760369「Message Receive」Froey_，https://freesound.org/s/760369/ ；258269「Mouth pop」jcallison，https://freesound.org/s/258269/ | CC0 1.0 |
| `wrong_note_1`–`wrong_note_3.mp3`（走调的一个音 `corrupt('shadow')`） | 歌单里那台立式钢琴的采样（UprightPianoKW，见「音乐」一节），单音 | 见「音乐」一节 |
| `phone_buzz.mp3` `door_handle.mp3` `door_creak.mp3` `whisper_bed.mp3`（新音效，`sfx(name)`） | freesound 384485 mobaudio，https://freesound.org/s/384485/ ；214003 FenrirFangs，https://freesound.org/s/214003/ ；842232 Sandwichbill，https://freesound.org/s/842232/ ；316797「Ghostly Whispers」dimbark1，https://freesound.org/s/316797/ | CC0 1.0 |
| `door_rattle.mp3`（有人在外面拧锁着的门） | freesound 218994「DoorLocked」，作者 Yap_Audio_Production，https://freesound.org/s/218994/ | CC BY 4.0（https://creativecommons.org/licenses/by/4.0/） |
| `pound_*.mp3` `monitor_creak_*.mp3`（截图暴怒时砸屏幕 `pound`） | freesound 872506「drumming with fists on a glass door with metal frame」IGS_EMBSEN，https://freesound.org/s/872506/ ；245941「Glass bang」sophiehall3535，https://freesound.org/s/245941/ ；406261「hit - glass - window 01」Anthousai，https://freesound.org/s/406261/ ；163363「banging window wooden frame」MikaF，https://freesound.org/s/163363/ ；586142「Plastic Window Creaks」Nox_Sound，https://freesound.org/s/586142/ ；610933「Glass Screen Protector Breaking & Cracking」unfa，https://freesound.org/s/610933/ ；868278「Breaking Plastic」ChristopherJngs，https://freesound.org/s/868278/ 。分层、加一点低频，越砸越失真（`art/audio/audio_agent/pound_build.py`） | CC0 1.0 |
| `scream_hit.mp3`（鸡叫那一下的尖叫 `WW.audio.scream`） | 真人女声尖叫：freesound 609973「woman scream」，作者 starnezio，https://freesound.org/s/609973/ ；开头倒放的惊恐吸气：freesound 112557「Frightened Breathing」，作者 nickrave，https://freesound.org/s/112557/ ；叠上降了 7 个半音的鸡叫（来源见上面的鸡叫一行）。尾巴做成磁带被卷住，0.62 秒硬切（`art/audio/audio_agent/scream_build.py`） | CC0 1.0 |
| `audio/voice/` 下她的所有预录台词（木头人、回放里的「小林 你在吗」） | 本机 TTS（Fun-CosyVoice3-0.5B，Apache-2.0）用她的音色提示合成，「温柔、带一点笑意」的说法（用户选的） | 原创 |
| `breath_in_1.mp3` `breath_in_2.mp3` `breath_in_3.mp3` | 她说话前的吸气：真实的贴麦呼吸录音，取自 freesound 513408「Woman Breathing ASMR 02」，作者 vero.marengere，https://freesound.org/people/vero.marengere/sounds/513408/ ；只做了切段、120 Hz 高通、8.5 kHz 低通和统一音量 | CC0 1.0 |
| `croak_1.mp3`–`croak_4.mp3` `croak_sting.mp3` | 原创的「咯咯」喉音动机，不是任何电影里的声音。原料是两段真人喉咙的嘎吱声：freesound 786060「Me Throat Creaking」（作者 Breaksmatter2006，https://freesound.org/people/Breaksmatter2006/sounds/786060/ ）和 462865「fry voice low」（作者 zztt，https://freesound.org/people/zztt/sounds/462865/ ）。把录音里的每一下声门脉冲单独切出来，按重新设计的节奏排列（几下分开的咔、越来越快的咯咯、一下卡住、再慢慢拖），加上嘴慢慢张合的共振峰变化。每一下都是录音里真实的喉音，没有合成 | CC0 1.0 |
| `audio/music/arc/box_*.mp3` | 第三段的八音盒版歌单：本站原创的四首歌（下雨的周二、热可可、台灯、晚安）只留旋律，用 GeneralUser GS 的八音盒音色（许可见「音乐」一节）重新渲染，放慢 12%、降低约 40 音分并越来越走音、去掉四分之一以上的音符、加重磁带抖晃（`art/audio/audio_agent/musicbox_build.py`） | 原创 |
| `audio/games/hanky_loop.mp3` `hanky_slow.mp3` `hanky_stop.mp3` | 丢手绢小游戏的童谣：本站原创的旋律（不是《丢手绢》那首歌，只配了原创的唱词「手绢手绢落在谁，不许回头不许说」），离线渲染成 23 秒的无缝循环。音色：GeneralUser GS 的八音盒和钢片琴（许可见「音乐」一节），加上 Versilian Community Sample Library（VCSL）的钟琴和拍手录音（Versilian Studios，CC0 1.0，https://github.com/sgossner/VCSL ）。每个音单独走一点音，整体加磁带抖晃、饱和和房间混响；慢放版放慢到 0.78 倍、再降约 70 音分并压脏；急停和回头的一记是同一批音色做的（磁带刹停、反向的钟琴、低频砸音）。渲染脚本 `hanky_music.py`（小游戏组） | 原创；GeneralUser GS 见上；VCSL CC0 1.0 |
| `audio/music/arc/drone_low.mp3` `drone_dis.mp3` | 第三、四段底下的低鸣：把本站原创歌单里的几小节做极端的频谱拉伸（paulstretch），降调、叠成小二度和三全音（`drones_build.py`）。没有用振荡器，也没有用别人的录音 | 原创 |

「你松手了」直接用了小游戏组的 `audio/voice/games/letgo.mp3`，没有另做。

「声音不对」（rethink §4.2：停笔后写字声还在、你耳机里的雨、整分钟的楼上脚步、房间里多一个人的呼吸、绝对安静）没有新文件，用的是上面已经列出的雨声、脚步、呼吸录音，在 `js/audio.js` 里实时摆放。

## 真实录音（`audio/sfx/real/`，2026-12-15）

这一批是给恐怖段落换上的真实录音，用来替换或补充上面那些偏粗糙的拟音。已经接进代码的：被踢出直播间以后门外的敲铁门、砸门，手指敲桌、撕纸、门缝外的长呼吸、同桌模式的贴耳呼吸（`data/sfx.json`、`js/audio.js`），笔仙和木头人的台灯开关（`light_switch_old_*`），筒子楼里的走跑单步、檐下雨声、水槽漏水、继电器、门锁、铁门、撞门、隔门的雨和拍门、日光灯、圆珠笔划纸、楼道雨声和底噪、远处的惨叫、开追的尖啸、湿衣摆、显示器断电、女鬼追来时的光脚步声（`js/games/vr/tongzilou-porch-and-ending.js`）。本批实机录音的用途、截取范围与响度见 `audio/sfx/real/manifest.json`。以下署名也包含制作备选录音，未启用的原件及清单保存在仓库的 `tools/sound/library/real/`，不随客户端分发。全部来自 Freesound，用的是网站公开的高质量试听版（不需要账号）。处理只有剪切、高通或低通、轻度降噪、限幅、统一响度（-16 LUFS，真峰值不超过 -1 dBTP）、淡入淡出和循环交叉淡化，没有合成任何声音。`door_pound_muffled.mp3` 和 `muffled_sub_rumble_underwater_drone_loop.mp3` 是同一段真实录音加低通，模拟隔着门听。

需要署名的（CC BY）：

| 文件 | 原始录音 | 作者 | 许可 |
|---|---|---|---|
| `scream_female_long.mp3` | "horror scream woman long.wav"，https://freesound.org/people/klankbeeld/sounds/171078/ | klankbeeld | CC BY 4.0（https://creativecommons.org/licenses/by/4.0/），已剪辑和统一响度 |

公共领域（CC0，不需要署名，这里照样注明）：

| 文件 | 原始录音 | 作者 |
|---|---|---|
| `male_zombie_monster_rasp_growl.mp3` | "Creepy_Breathing.wav"，https://freesound.org/people/georgisound/sounds/369294/ | georgisound |
| `breath_ear_slow_loop.mp3` | "Breathing of a human with half open mouth, close recording inside a car in a quiet desert"，https://freesound.org/people/felix.blume/sounds/684518/ | felix.blume |
| `chair_drag_concrete_2.mp3` `chair_drag_concrete.mp3` | "chair wood old push slide across concrete floor scrape.flac"，https://freesound.org/people/kyles/sounds/455673/ | kyles |
| `chair_drag_metal.mp3` | "Metal Chair Scraping Concrete Basement Floor.aif"，https://freesound.org/people/RutgerMuller/sounds/104351/ | RutgerMuller |
| `outdoor_street_traffic_cars_passing_loop.mp3` | "heavy wind battering hotel room curtains rattle against window and ceiling beams vibrate and grains of sand on roof3 facing balcony window Gaza 2016.wav"，https://freesound.org/people/kyles/sounds/406295/ | kyles |
| `door_bolt_light_1`–`door_bolt_light_3.mp3` | "Locking Metal Deadbolt on Wood Door"，https://freesound.org/people/steeltowngaming/sounds/537740/ | steeltowngaming |
| `door_deadbolt_1`–`door_deadbolt_4.mp3` | "Deadbolt lock and unlock"，https://freesound.org/people/mlink2020/sounds/538617/ | mlink2020 |
| `door_knock_metal_1`–`door_knock_metal_6.mp3` | "knocking on metalic door.wav"，https://freesound.org/people/bruno.auzet/sounds/661640/ | bruno.auzet |
| `door_pound_frantic.mp3` `door_pound_muffled.mp3` | "SeriesofDoorPounding.mp3"，https://freesound.org/people/shelbyshark/sounds/444701/ | shelbyshark |
| `thin_tin_shed_panel_shake_clatter.mp3` `door_pound_metal_1`–`door_pound_metal_6.mp3` | "SFX Metal Shed Door - Hits, Clangs, Rattle"，https://freesound.org/people/EpicWizard/sounds/264889/ | EpicWizard |
| `faucet_run.mp3` | "Sink Faucet Running"，https://freesound.org/people/JacksonML/sounds/336368/ | JacksonML |
| `finger_knock_wood_single_thud_1.mp3`–`finger_knock_wood_single_thud_4.mp3` | "fingers drumming on wooden table (clean).wav"，https://freesound.org/people/bouncyballblue/sounds/547013/ | bouncyballblue |
| `finger_tap_soft_1`–`finger_tap_soft_6.mp3` | "finger tap table counter wood various.wav"，https://freesound.org/people/kyles/sounds/452621/ | kyles |
| `flashlight_click_1.mp3` | "Flashlight Clicking On.wav"，https://freesound.org/people/baidonovan/sounds/187335/ | baidonovan |
| `flashlight_click_2.mp3` | "Flashlight Click On"，https://freesound.org/people/shaunhillyard/sounds/830459/ | shaunhillyard |
| `electric_bass_plucked_notes_amp_hum_loop.mp3` | "FXLM neon lights flicker bathroom.wav"，https://freesound.org/people/LudwigMueller/sounds/202612/ | LudwigMueller |
| `fluorescent_start.mp3` | "fluorescent light flickering 1.wav"，https://freesound.org/people/TemperMode/sounds/484157/ | TemperMode |
| `rooster_crow_strained.mp3` | "Chicken Scream - Roar"，https://freesound.org/people/Henlord/sounds/413826/ | Henlord |
| `iron_door_slam_1.mp3` | "door metal big heavy close kinda slam thud echo offmic.wav"，https://freesound.org/people/kyles/sounds/406197/ | kyles |
| `iron_door_slam_2.mp3` | "Fire door closing"，https://freesound.org/people/wlabarron/sounds/475313/ | wlabarron |
| `iron_door_slam_lock.mp3` | "Heavy steal door closing and locking.WAV"，https://freesound.org/people/Sandermotions/sounds/275441/ | Sandermotions |
| `light_switch_old_1`–`light_switch_old_3.mp3` | "Old Light Switch"，https://freesound.org/people/deleted_user_7146007/sounds/383842/ | deleted_user_7146007 |
| `mains_hum_loop.mp3` | "ground hum.flac"，https://freesound.org/people/kyles/sounds/454037/ | kyles |
| `garage_roller_shutter_rattle_with_voice.mp3` | "gate big rusty metal door garage open heavy creak rattle.flac"，https://freesound.org/people/kyles/sounds/637583/ | kyles |
| `metal_door_creak_high.mp3` | "DOORMet_metal door rusty creak high-pitched long creaking rumbling"，https://freesound.org/people/sabrinaaiuijijiji/sounds/828392/ | sabrinaaiuijijiji |
| `music_box_broken.mp3` | "broken music box 2"，https://freesound.org/people/f-r-a-g-i-l-e/sounds/613091/ | f-r-a-g-i-l-e |
| `music_box_hand_slow.mp3` | "Music Box - Magic Flute, Mozart.wav"，https://freesound.org/people/pooky1/sounds/432152/ | pooky1 |
| `music_box_ratchet_wind_with_chimes.mp3` | "Winding Up a Music Box"，https://freesound.org/people/wolfmagpie/sounds/760760/ | wolfmagpie |
| `heavy_cart_rumble_concrete_roll.mp3` | "fingernailsonplasterwall.mp3"，https://freesound.org/people/emsillcox/sounds/180682/ | emsillcox |
| `piezo_chainsaw_engine_sputter_buzz.mp3` | "Scratching Window with Nails"，https://freesound.org/people/vero.marengere/sounds/482226/ | vero.marengere |
| `contact_mic_guttural_beast_growl.mp3` | "Fingernail scratching along a flat wood surface - contact mic"，https://freesound.org/people/naturenotesuk/sounds/521697/ | naturenotesuk |
| `paper_tear_off.mp3` `pen_scribble_frantic.mp3` | "Pen Write Pad_Pen Scribble Pad.wav"，https://freesound.org/people/clgood/sounds/688618/ | clgood |
| `hydraulic_valve_hiss_squeak_1.mp3` `rusty_pulley_rattle_screech_2.mp3` | "water_hammer.wav"，https://freesound.org/people/Engineer_815/sounds/520957/ | Engineer_815 |
| `radiator_pipe_clank_with_room_chatter.mp3` | "Old gurgling radiator.m4a"，https://freesound.org/people/Spamanator/sounds/573791/ | Spamanator |
| `muffled_sub_rumble_underwater_drone_loop.mp3` | "Light rain from basement stairwell"，https://freesound.org/people/dkaufman/sounds/726574/ | dkaufman |
| `rain_eaves_drips_loop.mp3` | "AMB_Ext_Rain_Courtyard_Close_002.wav"，https://freesound.org/people/conleec/sounds/149237/ | conleec |
| `storm_rain_inside_moving_car_or_tarp_loop.mp3` | "Rain against closed window"，https://freesound.org/people/SpooksJH/sounds/681401/ | SpooksJH |
| `relay_click.mp3` | "Relay and loud click"，https://freesound.org/people/bassmosphere/sounds/384701/ | bassmosphere |
| `rooster_crow_indoor.mp3` | "Morning rooster crow"，https://freesound.org/people/JoMungus/sounds/719773/ | JoMungus |
| `rooster_scream.mp3` | "Cock Rooster Cockerel Scream Sound.wav"，https://freesound.org/people/featherstar/sounds/411424/ | featherstar |
| `scream_close_dry_bright_yelp.mp3` | "scream_female_muffled"，https://freesound.org/people/perspektywa_tn/sounds/844113/ | perspektywa_tn |
| `scream_far_male_1`–`scream_far_male_3.mp3` | "VOXScrm_Loud Scream Male Far Distant In Forest LCR"，https://freesound.org/people/VanEngelen/sounds/873717/ | VanEngelen |
| `shriek_chase_1`–`shriek_chase_2.mp3` | "Horror shrieks woman"，https://freesound.org/people/AderuMoro/sounds/320740/ | AderuMoro |
| `shriek_chase_3.mp3` | "Female Scream"，https://freesound.org/people/IENBA/sounds/850699/ | IENBA |
| `fluorescent_buzz_with_russian_speech_loop.mp3` | "Fluorescent Lamp Kolyan House Porch"，https://freesound.org/people/strangy/sounds/361889/ | strangy |
| `step_barefoot_1`–`step_barefoot_6.mp3` `steps_barefoot_slap.mp3` | "Bare Feet Tiles Lino Floor Slapping Padding.WAV"，https://freesound.org/people/Breezy2000uk/sounds/608369/ | Breezy2000uk |
| `step_corridor_1`–`step_corridor_6.mp3` `steps_corridor_walk.mp3` | "Staircase echo large reverb, footsteps, doors open close, claps for IRs (2012) .wav"，https://freesound.org/people/TRP/sounds/616847/ | TRP |
| `step_stair_1`–`step_stair_6.mp3` | "Japan_Matsudo_Hotel_Stairwell_Footsteps.wav"，https://freesound.org/people/RutgerMuller/sounds/365412/ | RutgerMuller |
| `slow_sparse_hard_slipper_taps.mp3` | "Child walking excitedly- Foley"，https://freesound.org/people/Wigglesworth/sounds/850275/ | Wigglesworth |
| `thunder_close_with_daytime_birds_tail.mp3` | "200817 Thunder, pretty close crack 4pm.flac"，https://freesound.org/people/TRP/sounds/567945/ | TRP |
| `thunder_close_2.mp3` | "Closeup Thunder Strike 01"，https://freesound.org/people/loganzsound/sounds/840628/ | loganzsound |
| `thunder_close_3.mp3` | "Thunderclap"，https://freesound.org/people/Fission9/sounds/534023/ | Fission9 |
| `transformer_hum_loop.mp3` | "hum electric transformer in large room2.flac"，https://freesound.org/people/kyles/sounds/453445/ | kyles |
| `bathroom_shower_wash_splash_hiss_loop.mp3` | "Water drips in stairwell.wav"，https://freesound.org/people/jekyll123/sounds/582921/ | jekyll123 |
| `bathroom_faucet_drain_then_slow_drips.mp3` | "Bathroom water leak 02.wav"，https://freesound.org/people/Daphne_in_Wonderland/sounds/383472/ | Daphne_in_Wonderland |
| `wet_cloth_slap_1`–`wet_cloth_slap_4.mp3` | "Impact: Wet Rag"，https://freesound.org/people/Sheyvan/sounds/523293/ | Sheyvan |
| `layered_female_spoken_english_collage_loop.mp3` | "indistinctwhispering.wav"，https://freesound.org/people/BlueSiren/sounds/377743/ | BlueSiren |
| `cartoon_male_gibberish_babble_1.mp3`–`cartoon_male_gibberish_babble_2.mp3` | "gibberish mumbling and whispering.aif"，https://freesound.org/people/frosthardr/sounds/346638/ | frosthardr |
| `wind_howl_with_loud_metal_dumpster_crash_loop.mp3` | "Old window gusty wind.wav"，https://freesound.org/people/poots/sounds/627793/ | poots |

## 3D 模型和程序库

- 主播模型（占位）：VRM1_Constraint_Twist_Sample，© 2022 pixiv Inc.，VRM Public License 1.0，https://github.com/vrm-c/vrm-specification 。之后会换成本站自己的角色。
- three.js 0.172（MIT），https://threejs.org 。直播画面和 3D 小游戏（`js/games/vr/`）用的是同一份，放在 `vendor/three/`，许可全文见 `vendor/three/LICENSE`。
- @pixiv/three-vrm 3.6.1（MIT），https://github.com/pixiv/three-vrm

## 字体

- 左上角「寞寞自习」四个字：站酷快乐体 ZCOOL KuaiLe（https://github.com/googlefonts/zcool-kuaile ），SIL Open Font License 1.1，全文见 `fonts/ZCOOLKuaiLe-OFL.txt`。只留了用到的几个字，存为 `fonts/kuaile-brand.woff2`。
- 手写字（便利贴、提问箱、会员区标题、她本子上的字和手部机位里的笔记）：龙藏体 Long Cang（© 2018 The Long Cang Project Authors，https://github.com/googlefonts/longcang ），SIL Open Font License 1.1，全文见 `fonts/LongCang-OFL.txt`。用 fonttools 子集化为 GB2312 一级字（3755 字）加常用标点、数字和字母，共 3980 个字形，存为 `fonts/longcang-gb1.woff2`。不在字库里的生僻字（比如观众名字里的）落到系统楷体。

## 图片

- 3D 木头人里墙角那个人（`img/games/vr/corner_a.png` `corner_b.png`）：图像模型（gpt-image-2.6）生成，白底抠图，第二张是在第一张上改的（头转过来一点），没有用任何真实可辨认的人。房间的贴图是代码画的，软木板、书架和窗外是从深夜房间图里裁的。
- 房间（深夜、傍晚、白天、下播）、摄像头画面、真人眼睛、粉丝画、会员表情：图像模型（gpt-image-2.6）生成后再手工挑选、裁切、合成。每张图的提示词和参数存在 `art/images/` 里同名的 `.json`。
- 粉丝画（`img/fanart/`）：以占位模型的截图做角色参考，按每位投稿人各自的画法和工具分别出图（蜡笔、水彩、手机涂鸦、作业本上的圆珠笔、打印出来的贴纸、水粉），每张抽几版、放进页面里比过再定。阿柚那张去掉了脸上的铅笔底稿线（`art/images/_scripts/fa2_noglasses.py`），芝士焗饭那张做成手机画板导出的样子（`fa3_phonepost.py`），在吗那张是在深夜房间图上重画的（`fa7_chair.py`），新出的几张见 `fanart2.py`。
- 会员表情（`img/emotes/`）：图像模型按"主播自己用鼠标画的"出了几版（`emotes2.py`），选一版切成 8 个（`emotes_cut.py`），再加上手抖的线、大小不一的构图和每个略有不同的颜色（`emotes_amateur.py`）。
- 白天的房间改成了阴天下雨：只重画了窗玻璃里的天（`art/images/_scripts/rainyday.py`）。白天的摄像头画面（`img/real/realcam_day.jpg`）由它生成，再做成廉价摄像头的画质。
- 回放缩略图（`img/thumbs/`）：直接截 3D 模型在当前房间图和窗上雨里的画面（`art/images/_scripts/thumbs2.py`），房间换了调色就重截一遍。`*_day.jpg` 是今天白天那几场生成的回放用的白天版本。
- 界面图标和观众头像：手写 SVG。
- 备用的观众头像（`img/ui/av-{ayou,beibei,chen,doujiang,goose,juzi,kiki,n27,nanfeng,ningmeng,qiyue,xiaolin}.svg`）：画好还没用上，留着以后给观众换。
- 摄像头"泄露画面"（`img/scene/realcam_*.jpg`，深夜和白天各一套）：空房间那张就是 `img/real/realcam` 的同一帧；有人的几张是图像模型（gpt-image-2.6）在这张图上改出来的，再对齐回原图（ECC 单应），只把人那一块抠回来（亮度比轮廓 + 柔和影子），椅子、台灯、显示器、书和桌子永远用原图的像素，所以几张图能逐像素叠在一起切换。最后统一做成廉价摄像头的画质（压暗、偏冷、桶形畸变、720p 噪点、过锐、JPEG）。脚本：`art/images/_scripts/scene_lib.py`、`scene_fg.py`、`scene_gen.py`、`scene_comp.py`、`scene_final.py`。
- 2026-12-22 换新房间后，`realcam*`、`collage/mirror.jpg`、`fanart/fa7.jpg` 都以新房间图为底，用 gpt-image-2.6 重画；人影对齐后抠回同一张空房间图，再压成摄像头画质。`fanart/fa7_x.jpg` 由新的 fa7 用代码压暗，`collage/peekshot.jpg` 是现在的直播页截图加原来的半张脸。
- "你身后"那组（`img/scene/behind_you*.jpg`）：图像模型生成一个背对镜头、只被显示器照亮的人（显示器后来垫高，好让屏幕整块露出来），屏幕留成纯浅灰，四个角的位置写在 `img/scene/behind_you.json`，页面在上面贴当前的直播页。有人站在椅子后面那张是在同一张图上改出来再合成回去的，白天版本同理。脚本：`scene_behind.py`、`scene_behind_final.py`。
- 暂时离开卡（`img/scene/brb.jpg`）：图像模型按"主播自己画的待机卡"出图，以粉丝画和会员表情做角色参考；撕裂的那一帧（`brb_glitch*.jpg`）是用代码把卡切成横条，露出下面摄像头画面（`realcam_near`），再加错位、色差和压缩块。
- 主播发的照片（`img/photo/`）：草稿纸（第 17 题）、窗外的雨、树上的鸡，都是图像模型生成，按手机照片或手机视频截图的样子裁切，加手机的降噪、锐化、抖动模糊和压缩。窗玻璃里的倒影是在同一张图上改出来的；草稿纸那张，关着的显示器里的倒影只重画了屏幕那一块，以房间图（`img/room/room_night.jpg`）做参考，再左右翻过来（`art/images/_scripts/scene_desk.py`）。
- 手机版"你身后"（`img/scene/behind_you_phone*.jpg`，屏幕位置在 `behind_you_phone.json`）：同样是图像模型生成一张、再在同一张图上改出"多一个人"和"回头"，只把改动的那一块合成回去，所以几张能逐像素切换。脚本：`scene_plot3.py`、`scene_phone_final.py`。摄像头画面里椅子上那层很淡的雾是代码画的（`scene_lib.chair_mist`）。
- 缓冲拼贴里"找来的"小图（`img/found/`）：图像模型按"2008 年左右小相机拍的、老网页上找来的照片"生成，缩成 320×240、调灰、加老相机锐化和低质量 JPEG（`art/images/_scripts/scene_found.py`）；`chair.jpg` 是从摄像头画面里裁出来的她的空椅子。
- 怪诗便利贴（`img/photo/poem17.jpg`）：桌上那张空白便利贴是图像模型生成的；上面的字是代码按文字一个字一个字排上去的（龙藏体，加上手写的歪斜、大小和压力变化，按便利贴的透视贴上去），所以文案改了可以直接重出（`scene_poem.py`，文字读 `data/her.json` 的 `poem17`）。
- 这几组（scene、photo、found）都没有用任何第三方图片素材。每张生成图的提示词和参数在 `art/images/scene/gen/` 里同名的 `.json`。
- 「猜你喜欢」里别的主播的自习直播缩略图（`img/recs/study_*.jpg`）：图像模型（gpt-image-2.6）生成的普通桌面机位画面（手、书、台灯、图书馆长桌、下雨的窗），没有人脸、没有真人、没有品牌，画里不带字；每张按各自的摄像头加了一点噪点、偏色和压缩，左上角的小计时器是代码画的（DejaVu Sans Mono，自由许可）（`art/images/_scripts/recs_thumbs.py`，提示词在 `art/images/recs/` 同名 `.json`）。
- 惊吓静帧（`img/scare/<void|smile|tilt|real>.png` 和 `*_tears.png`，每张都有一份同名的 `.jpg`，内容一样、体积小）：占位 3D 模型离线渲染（开发页 `dev/render.html` 的 `STAGE.renderStill`），眼睛、笑、歪头和黑色眼泪都是舞台自己的 `scareFace` 参数，嘴角再用代码拉宽一点；之后用代码加 RGB 错位、撕裂、拖影、坏块和噪点（`art/images/_scripts/scare.py`）。没有血，也没有自残的画面。
- 画框边的探头、专注力贴脸和图鉴预览由当前直播模型和小虹膜贴图共同渲染。探头和 `hand_edge.png` 使用透明底。只有贴着页面边缘的那一边是直的，贴边的位置写在 `img/scare/cutouts.json`（`scare_cutouts.py`）。
- 坏掉的会员表情（`img/emotes/*_x.png`）：在原表情上用代码挖掉眼睛、画成全黑带一个白点，再往下拖一点（`emotes_x.py`），然后和原表情一样缩小、加手抖的线。
- 坏掉的粉丝画（`img/fanart/*_x.jpg`）：图像模型（gpt-image-2.6）只重画眼睛和一处不对劲的细节，再用羽化遮罩合回原图，遮罩外一个像素都不动（`fanart_x.py`）。fa3 那张模型两次都没改，是手画的。
- 坏掉的头像（`img/ui/av-<key>_x.png`）：在原来的头像上用代码加东西：黑眼睛、变黑的雨和蒸汽、椅背里的一张脸、没有头的在吗；三张照片头像（海、焗饭、麦田）是在原图上用代码画上去的（`avatars_x.py`）。`av-her_x.svg` 是界面那边画的。
- 拼贴图（`img/collage/`）：用代码剪、贴、缩放、压成低质量 JPEG。里面的"照片"（眼睛、嘴、门边的脸、毕业合照、人人都换成她的脸的那张）全部是图像模型生成的，不是任何真人；她自己是 3D 模型的渲染；直播页面是本站的截图；椅子那张是 `img/real/realcam.jpg`（`collage_src.py`、`collage_renders.py`、`collage_shot.py`、`collage.py`）。
- 符号（`img/ui/sigil.svg`、`sigil.png`、`sigil_64.png`）和老网页小图（`img/oldweb/`：施工中、计数器、88×31 按钮、分隔线、闪字）：全部用代码画（`sigil.py`、`oldweb.py`），没有用任何素材，也没有扒老网站的图。按钮和闪字上的字用了文泉驿正黑（GPL，带字体例外）、GNU Unifont（SIL OFL 1.1）、思源黑体（SIL OFL 1.1）和 Verdana / Arial（只是把字画进了图里，没有分发字体文件）。
- 平台吉祥物小自习君（`img/mascot/<normal|watch|collage|back|offline>.png`）：原创，手写 SVG 再转 PNG（`mascot_draw.py`），五个状态轮廓完全对齐。`collage` 状态脸上那块剪下来的眼睛是图像模型生成的照片（`mascot_collage.py`）。`*_ghost.png` 是代码做的鬼影帧（`mascot_ghost.py`）。
- 丢手绢的背景（`img/games/hanky_room.jpg`）：图像模型（gpt-image-2.6）生成的夜里空教室，课桌推到墙边、地上一个粉笔画的圈、只有走廊的一点光，没有人、没有字。网页里再压暗、加颗粒和一圈暗角，圈、头像、走圈的小孩剪影、蜡烛和手绢都是代码画的（`js/games/hanky.js`），原创。
- 「自习室 1000 天」纪念图（`img/mascot/anniv.jpg`、`anniv_ghost.jpg`）：图像模型以小自习君为参考生成一排玩偶装（都是原创造型，没有参考任何现成作品的角色），再用代码做成褪色、颗粒、色边的老录像截图；鬼影版是同一张图的同一个布局，末尾那个长发剪影也是生成的（`mascot_anniv_api.py`、`mascot_anniv.py`）。


## Five-Act Real PBR & Recorded Foley Upgrade (2026-12)

See `img/games/pbr/CREDITS.md` for full Poly Haven CC0 photogrammetry PBR textures (`green_metal_rust`, `rusty_painted_metal`, `rusty_metal_04`, `rusty_metal`) and Freesound real recorded metal mailbox, brass key, concrete footstep, ballpoint pen roll, finger desk-tapping, paper tearing, linen rustle, and fluorescent ballast audio attributions.

### PR #20 真实拟音、314 多曲目长配乐与终局明亮空间实录母带（2026-12）

本节记录 `audio/sfx/` 新增的 16 个真实录音拟音与 `0314` 豪华安全屋分舞种长循环配乐（全部由真实 CC0 / CC BY / Public Domain 现场录音与器乐母带经 `ffmpeg` 裁剪对齐起音、立体声声像自动化、无缝交叉淡化循环与响度校准制作，零 WebAudio `createOscillator` 合成音，零 TTS 语音）：

| 文件 | 原始录音 / 器乐来源 | 作者 | 许可与署名 |
|---|---|---|---|
| `glass_thud_cartoon_balloon_groan.mp3` | "hit - glass - window 01"（freesound 406261）、"palm_squeak"（freesound 396053）、"glass_creak"（freesound 174754）分层慢速摩擦与玻璃受力混音 | Anthousai、EricsSoundschmiede、sgarrison2127 | CC0 1.0 |
| `rubber_seal_fart_like_groan.mp3` | 手指扣紧木框实录（freesound 838083）+ "Plastic Window Creaks"（freesound 586142）+ "Creaking in Room 8"（freesound 590171） | Freesound CC0 录音者、Nox_Sound、Greg_Surr | CC0 1.0 |
| `heavy_linen_coat_rustle_pan_right.mp3` | 室内实录脚步（freesound 369837、531013）+ 亚麻长裙摆摩擦（freesound 150445），做 `0.0 → +0.92` 向右走出画框立体声平移与远去房间残响 | SpliceSound、Noted451、Freesound 150445 作者 | CC0 1.0 |
| `female_tired_sigh_exhale.mp3` | "Four sighs.ogg"（Wikimedia Commons: `File:Four_sighs.ogg` 短促鼻息轻嗤切片）+ "woman sigh"（freesound 384992）+ 厚麻衣袖微动（freesound 163164），零 TTS 语音 | ezwa、threadzz、Freesound 163164 作者 | Public Domain / CC0 1.0 |
| `dm_tape_snap_erase.mp3` | "Mechanical sound (Gravity Sound).wav"（Wikimedia Commons: `File:Mechanical_sound_(Gravity_Sound).wav`）+ 机械开关与脆纸抽离实录（freesound 653976） | Gravity Sound（https://www.gravitysound.studio/ ）、Freesound 653976 作者 | CC BY 4.0（https://creativecommons.org/licenses/by/4.0/ ）/ CC0 1.0，已剪辑混合 |
| `leak_near_mic_breath.mp3` | "Woman Breathing ASMR 02"（freesound 513408）+ "Woman Exasperated Sigh, Breathe Out"（freesound 663651）+ "Office chair creaking"（freesound 767051） | vero.marengere、monsterthing、ThabzMalik | CC0 1.0 |
| `lamp_tungsten_sizzle.mp3` | "Buzzing Faulty and Sparking Fluorescent Light"（freesound 737060）里灯丝跳火的一段，https://freesound.org/people/iainmccurdy/sounds/737060/ | iainmccurdy | CC BY 4.0（https://creativecommons.org/licenses/by/4.0/ ），已剪辑 |
| `paper_taut_snap_kick.mp3` | 紧绷纸面崩裂实录（freesound 170311、653976）+ 物理低频弹震实录 "Impact 1b"（freesound 636880） | Freesound 170311 / 653976 作者、MathewHenry | CC0 1.0 |
| `safe314_spotlight_stinger.mp3` | 重型金属接触器合闸实录（freesound 469627）+ "Ceremonial Fanfare - Concert Band"（Wikimedia Commons，美国空军传统军乐团铜管重拍）+ "Funk Game Loop"（ISRC USUAN1100839）鼓铜管齐奏重音 | Freesound 469627 作者、United States Air Force Heritage of America Band、Kevin MacLeod（incompetech.com） | CC0 1.0 / Public Domain / CC BY 3.0 |
| `safe314_september.mp3` | 用户提供的 "September"（`0314` 登场、宿舍舞 → 猩猩挠头 → 新宝岛），从乐队全进来的拍点裁起，已做响度统一 | Earth, Wind & Fire | 商业录音，用户决定用于本项目 |
| `safe314_waltz2.mp3` | 用户提供的 Suite for Variety Orchestra No.1 之 "Waltz No.2"（`0314` 芭蕾 → 探戈 → 新疆舞 → 反弹琵琶 → 社会摇 → 极乐净土 → Thriller），从主旋律裁起，已做响度统一 | 肖斯塔科维奇曲；Theodore Kuchar 指挥 National Symphony Orchestra of Ukraine | 商业录音，用户决定用于本项目 |
| `safe314_spring.mp3` | 用户提供的《春节序曲》（`0314` 堡垒之夜舞蹈系列 `M91–M108`），从头放，已做响度统一 | 中国交响乐团 | 商业录音，用户决定用于本项目 |
| `safe314_track_hiphop.mp3` | "Funky Chunk"（ISRC USUAN1500054，Wikimedia Commons: `File:Funky_Chunk_(ISRC_USUAN1500054).mp3`），28 秒无缝循环（用于 `0314` 街舞系列 `M71–M77`） | Kevin MacLeod（incompetech.com） | CC BY 3.0（https://creativecommons.org/licenses/by/3.0/ ），已做无缝循环剪辑与响度统一 |

### 近处的笔声和缓冲时的房间声

以下 Freesound 实录均采用 CC0 1.0，剪辑后做了滤波和音量调整。

- `cap_1.mp3` 至 `cap_3.mp3` 来自 dmunk 的 [Clicking Pen.wav](https://freesound.org/people/dmunk/sounds/331967/)，取同一支笔的三次按压和弹起。
- `pen_drag.mp3` 来自 microman502 的 [Fake writing sounds](https://freesound.org/people/microman502/sounds/615343/)，取笔与纸面摩擦的一段。
- `wet_mud_squelch_plunger_pop.mp3` 来自 miacx 的 [swallowing water](https://freesound.org/people/miacx/sounds/614488/)。
- `curtain_rings_rod_slide.mp3` 来自 shelbyshark 的 [Open Close Curtain.wav](https://freesound.org/people/shelbyshark/sounds/521218/)。

### 掉笔和假门

- `pen_landing.mp3` 剪自 DrDufus 的 [pen drop on desk.wav](https://freesound.org/people/DrDufus/sounds/550868/)（Freesound，CC0 1.0），保留落桌声，滤去低频。
- `tts_fake_door_female_dialogue_sprite.mp3` 用项目本地 Fun-CosyVoice3 预先合成固定台词。浏览器只播放本局私聊中逐字相符的片段。

## 能猫直播 · 轮播频道

以下素材使用 [Mixkit Stock Video Free License](https://mixkit.co/license/#videoFree)，仅用于客户端内的频道画面。横屏取景、剪去音轨、转为 960×540 VP9，另以同一画面制作频道封面。声效来自游戏现有素材。

- `cat` [Pet owner playing with a cute cat](https://mixkit.co/free-stock-video/pet-owner-playing-with-a-cute-cat-1779/)
- `dog` [Young Corgi chasing after a tennis ball in the park](https://mixkit.co/free-stock-video/young-corgi-chasing-after-a-tennis-ball-in-the-park-45868/)
- `rabbit` [Gray rabbit and an apple](https://mixkit.co/free-stock-video/gray-rabbit-and-an-apple-25109/)
- `reef` [Tropical fish in an aquarium](https://mixkit.co/free-stock-video/tropical-fish-in-an-aquarium-45376/)
- `jelly` [Beuatiful white jellyfish floating through dark ocean waters](https://mixkit.co/free-stock-video/beuatiful-white-jellyfish-floating-through-dark-ocean-waters-45404/)
- `falls` [Waterfall with greenery and moss](https://mixkit.co/free-stock-video/waterfall-with-greenery-and-moss-45315/)
- `surf` [Waves crashing ocean background](https://mixkit.co/free-stock-video/waves-crashing-ocean-background-7271/)
- `train` [Train heading along a rural route](https://mixkit.co/free-stock-video/train-heading-along-a-rural-route-27768/)
- `rain` [Nighttime park with illuminated streetlights and trees](https://mixkit.co/free-stock-video/nighttime-park-with-illuminated-streetlights-and-trees-100417/)
- `peak` [Fog on the heights of the snowy mountains](https://mixkit.co/free-stock-video/fog-on-the-heights-of-the-snowy-mountains-4396/)
- `street` [Pedestrian walk in Tokyo](https://mixkit.co/free-stock-video/pedestrian-walk-in-tokyo-4231/)
- `city` [Big city at night from an aerial shot](https://mixkit.co/free-stock-video/big-city-at-night-from-an-aerial-shot-49878/)
- `coffee` [Serving a sparkling cappuccino in a cup](https://mixkit.co/free-stock-video/serving-a-sparkling-cappuccino-in-a-cup-41859/)
- `clay` [Molding clay pottery wheel close up](https://mixkit.co/free-stock-video/molding-clay-pottery-wheel-close-up-32085/)
- `paint` [Detail view of an artist painting a picture](https://mixkit.co/free-stock-video/detail-view-of-an-artist-painting-a-picture-40310/)
- `sketch` [Hand of an artist drawing on a canvas](https://mixkit.co/free-stock-video/hand-of-an-artist-drawing-on-a-canvas-36721/)
- `hoops` [Ball scoring in a basketball ring with metal mesh](https://mixkit.co/free-stock-video/ball-scoring-in-a-basketball-ring-with-metal-mesh-13733/)
- `tennis` [Two people playing tennis aerial view](https://mixkit.co/free-stock-video/two-people-playing-tennis-aerial-view-880/)
- `board` [POV of a longboard on the road](https://mixkit.co/free-stock-video/pov-of-a-longboard-on-the-road-21287/)
- `robot` [Robot working in an electronics manufacturing facility](https://mixkit.co/free-stock-video/robot-working-in-an-electronics-manufacturing-facility-47258/)
- `fire` [Burning logs and flames](https://mixkit.co/free-stock-video/burning-logs-and-flames-25027/)
- `moon` [Full moon with a soft haze](https://mixkit.co/free-stock-video/full-moon-with-a-soft-haze-4433/)
- `keys` [Typing on a laptop, close up.](https://mixkit.co/free-stock-video/typing-on-a-laptop-close-up-1781/)
- `wok` [Chef cooking stir fry vegetables on high heat](https://mixkit.co/free-stock-video/chef-cooking-stir-fry-vegetables-on-high-heat-47555/)
