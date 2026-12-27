# 现有音效全量逐耳试听与改名清单（2026-12-27）

我们对仓库内 `site/audio/sfx/`（含 `real/`）的 294 个音效文件和 `site/audio/games/` 的 20 个小游戏音频文件（合计 314 个 `.mp3`）逐一做了全长试听核对。其余 254 个文件听感与现有命名相符；下面列出 60 个听感与文件名不符、混入正常人说话或白天鸟鸣、音色严重失真或命名语义不明的文件。

这份清单只提供原始路径、建议改名、实听内容和当前代码引用位置，没有在仓库里直接改名或替换现有游戏引用，交由本地 agents 结合剧情和混音自行决定是重命名、二次裁剪（例如切掉开头人声和尾音鸟鸣），还是直接用本次新增的纯净实录替换。

机器可读版本见 `tools/sound/sfx_relabel_audit_60.json`。

## 一、严重名不副实（17 个文件）

| 现有文件路径 | 建议重命名路径 | 实听内容与问题 | 当前运行时引用 |
|---|---|---|---|
| `site/audio/sfx/real/fluorescent_flicker_loop.mp3` | `site/audio/sfx/real/electric_bass_plucked_notes_amp_hum_loop.mp3` | 电贝斯连续拨奏低音音符并伴随音箱电流底噪，完全不是日光灯管闪烁（Freesound #202612 (CC0)） | `site/js/games/vr/tongzilou-porch-and-ending.js (FOLEY_FILES.fluorescent_flicker_loop)` |
| `site/audio/sfx/real/curtain_wind_rattle_loop.mp3` | `site/audio/sfx/real/outdoor_street_traffic_cars_passing_loop.mp3` | 室外马路汽车连续驶过的胎噪与风噪，完全不是室内窗帘被风吹动拍窗（Freesound #406295 (CC0)） | 未接入运行时 |
| `site/audio/sfx/real/pipe_water_hammer_1.mp3` | `site/audio/sfx/real/hydraulic_valve_hiss_squeak_1.mp3` | 高频液压阀门泄压嘶嘶声与尖锐摩擦，不是老楼水管低频水锤闷响（Freesound #520957 (CC0)） | 未接入运行时 |
| `site/audio/sfx/real/pipe_water_hammer_2.mp3` | `site/audio/sfx/real/rusty_pulley_rattle_screech_2.mp3` | 金属件哗啦晃动接生锈滑轮尖啸，不是水管水锤震动（Freesound #520957 (CC0)） | 未接入运行时 |
| `site/audio/sfx/real/water_drip_stairwell_loop.mp3` | `site/audio/sfx/real/bathroom_shower_wash_splash_hiss_loop.mp3` | 浴室花洒持续喷淋与洗漱泼溅白噪，不是安静楼梯井稀疏滴水（Freesound #582921 (CC0)） | 未接入运行时 |
| `site/audio/sfx/real/hen_scream.mp3` | `site/audio/sfx/real/rooster_crow_strained.mp3` | 标准的公鸡打鸣声，不是母鸡惨叫（Freesound #413826 (CC0)） | 未接入运行时 |
| `site/audio/sfx/real/nail_scratch_window.mp3` | `site/audio/sfx/real/piezo_chainsaw_engine_sputter_buzz.mp3` | 压电接触麦过载，实听如同二冲程油锯引擎突突轰鸣，听不出指甲抓玻璃（Freesound #482226 (CC0)） | 未接入运行时 |
| `site/audio/sfx/real/nail_scratch_plaster.mp3` | `site/audio/sfx/real/heavy_cart_rumble_concrete_roll.mp3` | 重型推车或轨道车轮在水泥地面隆隆滚过的低频轰鸣，不是指甲抓白灰墙（Freesound #180682 (CC0)） | `site/js/games/vr/tongzilou-porch-and-ending.js (FOLEY_FILES.nail_scratch_plaster)`、`site/js/tower-hunt.js` |
| `site/audio/sfx/real/nail_scratch_wood.mp3` | `site/audio/sfx/real/contact_mic_guttural_beast_growl.mp3` | 接触麦录制的低频木面摩擦，实听像猛兽喉咙低吼或打鼾，不像指甲抓木门（Freesound #521697 (CC0)） | 未接入运行时 |
| `site/audio/sfx/flame.mp3` | `site/audio/sfx/synth_noise_wave_splash_whoosh.mp3` | 滤波白噪呼啸，实听像海浪拍打或马桶冲水，不像火苗燃烧（代码合成） | `site/js/audio.js (EXTRA.flame)` |
| `site/audio/sfx/yq_burn.mp3` | `site/audio/sfx/synth_plastic_bag_crinkle_wash.mp3` | 随机噪声爆点加低通噪声，实听像揉搓塑料袋或砂砾冲刷，不像烧纸（代码合成） | `site/js/audio.js (EXTRA.yq_burn)`、`site/js/yinqi.js` |
| `site/audio/sfx/realroom.mp3` | `site/audio/sfx/saturated_static_crowd_applause_like_loop.mp3` | 手机雨声经重度自动增益与双曲正切饱和后，实听像大礼堂持续密集鼓掌加静电底噪（Freesound #205958 + 合成电流与握持声） | `site/data/sfx.json (sounds.realroom)`、`site/js/audio.js (FALLBACK.realroom)` |
| `site/audio/sfx/room_tone.mp3` | `site/audio/sfx/heavy_rain_or_hvac_airflow_roar_loop.mp3` | 母带拉升至 -23 LUFS 后实听为强风管气流或窗外大雨轰鸣（运行时靠 -28 dB 衰减压低），单独听并非安静房间空气声（Freesound #427838 (CC0)） | `site/data/sfx.json (sounds.room_tone)`、`site/js/audio.js (FALLBACK.room_tone)` |
| `site/audio/sfx/apex_bright_room_tone.mp3` | `site/audio/sfx/heavy_rain_waterfall_wash_loop.mp3` | 两层底噪叠加放大后实听像瀑布或暴雨冲刷白噪，不是安静明亮房间的空气声（Freesound #427838 + #620683） | `site/data/sfx.json (sounds.apex_bright_room_tone)`、`site/js/audio.js (EXTRA.apex_bright_room_tone)`、`site/js/games/vr/tongzilou-porch-and-ending.js` |
| `site/audio/sfx/whisper_quiz.mp3` | `site/audio/sfx/lpc_static_dry_cough_burst.mp3` | LPC 噪声激励失真严重，实听是一声短促干咳或静电喷气，听不出耳语「好」字（Fun-CosyVoice3 + LPC 气声声码器） | `site/js/audio.js (EXTRA.whisper_quiz)` |
| `site/audio/games/ask/air.mp3` | `site/audio/games/ask/crowded_street_station_commotion_loop.mp3` | 12 秒嘈杂街市或车站大厅人群喧哗与叫嚷循环，不是安静自习室空气底噪（小游戏《换我问你》环境轨） | `site/js/games/vr/ask3d.js` |
| `site/audio/games/ask/ink.mp3` | `site/audio/games/ask/hot_oil_sizzle_or_soda_fizz.mp3` | 3 秒热油煎炸滋滋声或碳酸汽水密集气泡声，不像笔尖在纸上摩擦（小游戏《换我问你》走笔连续轨） | `site/js/games/vr/ask3d.js` |

## 二、混入正常人声、白昼鸟鸣或突兀巨响（11 个文件）

| 现有文件路径 | 建议重命名路径 | 实听内容与问题 | 当前运行时引用 |
|---|---|---|---|
| `site/audio/sfx/real/corridor_night_tone_loop.mp3` | `site/audio/sfx/real/heavy_turbine_vent_drone_with_human_sigh_loop.mp3` | 重工业风机低鸣中，在 00:14–00:16 混入一声清晰的真人叹气声（Freesound #635718 (CC0)） | `site/js/games/vr/tongzilou-porch-and-ending.js (FOLEY_FILES.corridor_night_tone_loop)` |
| `site/audio/sfx/real/stairwell_lamp_tone_loop.mp3` | `site/audio/sfx/real/fluorescent_buzz_with_russian_speech_loop.mp3` | 灯管嗡鸣中在 00:03–00:05 与 00:29–00:34 混入响亮的俄语男声说话与交谈（Freesound #361889 (CC0)） | 未接入运行时 |
| `site/audio/sfx/real/metal_door_creak_heavy.mp3` | `site/audio/sfx/real/garage_roller_shutter_rattle_with_voice.mp3` | 实为车库卷帘门哗啦推拉声，且在 00:05 混入现场人声说话（Freesound #637583 (CC0)） | `site/js/games/vr/tongzilou-porch-and-ending.js (FOLEY_FILES.metal_door_creak_heavy)` |
| `site/audio/sfx/real/radiator_gurgle.mp3` | `site/audio/sfx/real/radiator_pipe_clank_with_room_chatter.mp3` | 老暖气管金属敲击声中，在 00:01–00:06 与 00:24–00:27 混入室内多人聊天和笑声（Freesound #573791 (CC0)） | 未接入运行时 |
| `site/audio/sfx/real/rain_stairwell_loop.mp3` | `site/audio/sfx/real/transit_hall_water_roar_with_crowd_voices_loop.mp3` | 公共通道水流轰鸣中，在 00:09–00:12、00:17–00:23、00:30–00:33 多处混入路人说话声（Freesound #726574 (CC0)） | `site/js/games/vr/tongzilou-porch-and-ending.js (FOLEY_FILES.rain_stairwell_loop)` |
| `site/audio/sfx/real/wind_old_window_loop.mp3` | `site/audio/sfx/real/wind_howl_with_loud_metal_dumpster_crash_loop.mp3` | 前半段为窗缝呼啸风声，00:31–00:46 突然出现巨响铁皮垃圾箱或铁板翻砸声，不能做平铺循环（Freesound #627793 (CC0)） | 未接入运行时 |
| `site/audio/sfx/real/thunder_close_1.mp3` | `site/audio/sfx/real/thunder_close_with_daytime_birds_tail.mp3` | 近处炸雷尾音段（00:08–00:13）录有清晰的白天户外鸟鸣声，深夜场景会穿帮（Freesound #567945 (CC0)） | 未接入运行时 |
| `site/audio/sfx/rain_distant.mp3` | `site/audio/sfx/rain_daytime_courtyard_birds_chatter_loop.mp3` | 白天院落雨声，全程夹杂清脆鸟叫、街巷远处人声与车流声（Freesound #502692 (CC0)） | `site/data/sfx.json (sounds.rain_distant)`、`site/js/audio.js (FALLBACK.rain_distant)` |
| `site/audio/sfx/bed_library.mp3` | `site/audio/sfx/public_reading_hall_chatter_kid_shout_loop.mp3` | 公共阅览室录音，00:13 有重物摔落声、00:35 有交谈和小孩叫喊声、00:48 有咳嗽声（Freesound #620683 (CC0)） | `site/data/sfx.json (sounds.bed_library)` |
| `site/audio/games/rollcall/hall.mp3` | `site/audio/games/rollcall/occupied_public_hall_chatter_claps_loop.mp3` | 24 秒有人活动的大厅底噪，混有交谈声并在 00:09 有一记响亮拍手声（小游戏《晚自习点名》大厅环境轨） | `site/js/games/vr/rollcall3d.js` |
| `site/audio/sfx/pen.mp3` | `site/audio/sfx/mechanical_pencil_writing_voice_at_head.mp3` | 开头 00:00–00:01.8（含 sfx.json 前两段切片）带轻微背景人声说话，00:02.5–00:32 为干净自动铅笔写字声（Freesound #833488 (CC0)） | `site/data/sfx.json (sounds.pen)`、`site/js/games/bixian.js`、`tools/test/bake_eighth.py` |

## 三、音色失真、卡通滑音或节奏力度不符（25 个文件）

| 现有文件路径 | 建议重命名路径 | 实听内容与问题 | 当前运行时引用 |
|---|---|---|---|
| `site/audio/sfx/ib_frame_grip_creak.mp3` | `site/audio/sfx/rubber_seal_fart_like_groan.mp3` | 塑胶窗框摩擦慢放后听感像橡胶放气声或鸭叫，缺乏手指扣紧木框的沉重感（Freesound #838083 + #586142 + #590171） | `site/data/sfx.json`、`site/js/audio.js`、`site/js/games/vr/tongzilou-porch-and-ending.js` |
| `site/audio/sfx/ib_glass_palm_press.mp3` | `site/audio/sfx/glass_thud_cartoon_balloon_groan.mp3` | 一声闷响后接气球漏气般的夸张卡通滑音，不像手掌贴压玻璃（Freesound #406261 + #396053 + #174754） | `site/data/sfx.json`、`site/js/audio.js`、`site/js/games/vr/tongzilou-porch-and-ending.js` |
| `site/audio/sfx/palm_squeak.mp3` | `site/audio/sfx/rubber_squeegee_cartoon_slide_squeak.mp3` | 橡胶刮水器快速滑过玻璃的卡通尖滑音（Freesound #396053 (CC0)） | `site/js/audio.js (EXTRA.palm_squeak)` |
| `site/audio/sfx/glass_creak_1.mp3` | `site/audio/sfx/zipper_or_nylon_teeth_zip_1.mp3` | 实听像拉链或尼龙齿快速拉过，不像玻璃受压吱呀开裂（Freesound #174754 (CC0)） | `site/js/audio.js (EXTRA.glass_creak)`、`tools/test/bake_eighth.py` |
| `site/audio/sfx/glass_creak_2.mp3` | `site/audio/sfx/zipper_or_nylon_teeth_zip_2.mp3` | 实听像拉链或尼龙齿快速拉过，不像玻璃受压吱呀开裂（Freesound #174754 (CC0)） | `site/js/audio.js (EXTRA.glass_creak)` |
| `site/audio/sfx/swallow.mp3` | `site/audio/sfx/wet_mud_squelch_plunger_pop.mp3` | 极夸张的湿泥拔出或皮搋子啵的一声，不像真人喝水吞咽（Freesound #614488 (CC0)） | `site/js/audio.js (EXTRA.swallow)` |
| `site/audio/sfx/lamp_hum.mp3` | `site/audio/sfx/faulty_neon_ballast_arc_sputter_loop.mp3` | 故障高压灯管镇流器剧烈电弧噼啪跳火，不是普通书桌台灯平稳的电流嗡鸣（Freesound #737060 (CC BY 4.0)） | `site/data/sfx.json (sounds.lamp_hum)`、`site/js/audio.js (FALLBACK.lamp_hum)`、`site/js/games/bixian.js` |
| `site/audio/sfx/real/breath_creepy.mp3` | `site/audio/sfx/real/male_zombie_monster_rasp_growl.mp3` | 夸张的成年男性丧尸怪兽式粗哑喉音低吼，不像门缝外克制的真人喘息（Freesound #369294 (CC0)） | `site/data/sfx.json (sounds.door_crack_long_breath)`、`site/js/games/vr/tongzilou-porch-and-ending.js (FOLEY_FILES.breath_creepy)` |
| `site/audio/sfx/real/whisper_layered_loop.mp3` | `site/audio/sfx/real/layered_female_spoken_english_collage_loop.mp3` | 正常嗓音朗读英语句子的多轨女声叠录拼贴，不是无词气声耳语（Freesound #377743 (CC0)） | 未接入运行时 |
| `site/audio/sfx/real/whisper_mutter_1.mp3` | `site/audio/sfx/real/cartoon_male_gibberish_babble_1.mp3` | 喜剧花栗鼠式男性快嘴胡言乱语嘟囔，带滑稽感（Freesound #346638 (CC0)） | 未接入运行时 |
| `site/audio/sfx/real/whisper_mutter_2.mp3` | `site/audio/sfx/real/cartoon_male_gibberish_babble_2.mp3` | 喜剧花栗鼠式男性快嘴胡言乱语嘟囔，带滑稽感（Freesound #346638 (CC0)） | 未接入运行时 |
| `site/audio/sfx/real/scream_far_female_muffled.mp3` | `site/audio/sfx/real/scream_close_dry_bright_yelp.mp3` | 极近场、干且高频明亮的短促女声惊叫，既不远也没有隔墙闷感（Freesound #844113 (CC0)） | `site/js/games/vr/tongzilou-porch-and-ending.js (FOLEY_FILES.scream_far_4)` |
| `site/audio/sfx/real/scream_outside_female.mp3` | `site/audio/sfx/real/scream_bright_yelp_slapback_echo.mp3` | 上述近场明亮短促女声惊叫直接加人工拍击回声，缺乏室外远距高频衰减（Freesound #844113 派生） | `site/js/audio.js (EXTRA.scream_far_her)` |
| `site/audio/sfx/real/door_pound_frantic_metal.mp3` | `site/audio/sfx/real/thin_tin_shed_panel_shake_clatter.mp3` | 室外轻薄铁皮工具棚板哗啦晃动，没有公寓防盗铁门被猛砸的厚重感（Freesound #264889 (CC0)） | `site/js/games/vr/tongzilou-porch-and-ending.js (FOLEY_FILES.door_pound_frantic_metal)` |
| `site/audio/sfx/mailbox_jam_rattle.mp3` | `site/audio/sfx/small_keyring_coins_light_jingle.mp3` | 小串钥匙或硬币清脆轻晃，不像锈死铁皮信报箱门卡住猛拽（Freesound 实录） | `site/js/games/vr/tongzilou-porch-and-ending.js (FOLEY_FILES.mailbox_jam_rattle)` |
| `site/audio/sfx/real/finger_drum_1.mp3` | `site/audio/sfx/real/finger_knock_wood_single_thud_1.mp3` | 单次木桌闷敲一声，不是多根手指连续轮敲桌面（Freesound #547013 (CC0)） | 未接入运行时 |
| `site/audio/sfx/real/finger_drum_2.mp3` | `site/audio/sfx/real/finger_knock_wood_single_thud_2.mp3` | 单次木桌闷敲一声，不是多根手指连续轮敲桌面（Freesound #547013 (CC0)） | 未接入运行时 |
| `site/audio/sfx/real/finger_drum_3.mp3` | `site/audio/sfx/real/finger_knock_wood_single_thud_3.mp3` | 单次木桌闷敲一声，不是多根手指连续轮敲桌面（Freesound #547013 (CC0)） | 未接入运行时 |
| `site/audio/sfx/real/finger_drum_4.mp3` | `site/audio/sfx/real/finger_knock_wood_single_thud_4.mp3` | 单次木桌闷敲一声，不是多根手指连续轮敲桌面（Freesound #547013 (CC0)） | 未接入运行时 |
| `site/audio/sfx/real/steps_child.mp3` | `site/audio/sfx/real/slow_sparse_hard_slipper_taps.mp3` | 约每秒一步的缓慢稀疏硬底拖鞋轻敲，听不出小孩急促小碎步特征（Freesound #850275 (CC0)） | 未接入运行时 |
| `site/audio/sfx/rain_window.mp3` | `site/audio/sfx/hail_patter_on_plastic_skylight_loop.mp3` | 密集冰雹或爆米花式脆点敲打塑料天窗顶棚，偏硬脆，不像普通竖直玻璃窗淋雨（Freesound #577297 (CC0)） | `site/data/sfx.json (sounds.rain_window)`、`site/js/audio.js`、`site/js/games/vr/tongzilou-porch-and-ending.js`、`tools/test/bake_eighth.py` |
| `site/audio/sfx/real/rain_window_heavy_loop.mp3` | `site/audio/sfx/real/storm_rain_inside_moving_car_or_tarp_loop.mp3` | 像坐在行驶轿车内或帐篷篷布下听见的大雨混杂胎噪低频轰鸣（Freesound #681401 (CC0)） | 未接入运行时 |
| `site/audio/sfx/real/rain_behind_door_loop.mp3` | `site/audio/sfx/real/muffled_sub_rumble_underwater_drone_loop.mp3` | 重度低通后只剩水下或锅炉房般的浑浊超低频轰鸣，已分辨不出雨声（Freesound #726574 加 300 Hz 重度低通） | `site/js/games/vr/tongzilou-porch-and-ending.js (FOLEY_FILES.rain_behind_door_loop)` |
| `site/audio/sfx/taunt_cold_chuckle_breath.mp3` | `site/audio/sfx/female_tired_sigh_exhale.mp3` | 正常疲惫女性长叹一口气，没有冷笑或轻嗤（Wikimedia Four_sighs.ogg + Freesound #384992） | `site/data/sfx.json`、`site/js/audio.js`、`site/js/games/vr/tongzilou-porch-and-ending.js` |
| `site/audio/sfx/whine_thin.mp3` | `site/audio/sfx/theremin_like_wavering_mid_whistle.mp3` | CRT 行频降调十倍后听感像特雷门琴颤动的中频电子哨音，不是高频细啸叫（Freesound #693863 降调十倍） | `site/js/audio.js (EXTRA.whine_thin)` |

## 四、裸文件名语义不明、双状态拼接或对白精灵归位（7 个文件）

| 现有文件路径 | 建议重命名路径 | 实听内容与问题 | 当前运行时引用 |
|---|---|---|---|
| `site/audio/sfx/rings.mp3` | `site/audio/sfx/curtain_rings_rod_slide.mp3` | 金属窗帘环在窗帘杆上哗啦拉过（原名 rings 易误解为电话铃或耳鸣）（Freesound #521218 (CC0)） | `site/js/audio.js (EXTRA.rings)` |
| `site/audio/sfx/door-replies.mp3` | `site/audio/sfx/tts_fake_door_female_dialogue_sprite.mp3` | 53 秒假门中文女声 TTS 台词精灵（放在 sfx/ 根目录易被误认为门声拟音）（Fun-CosyVoice3 本地预合成） | `site/js/door-voices.js` |
| `site/audio/sfx/ib_walkout_pan_steps.mp3` | `site/audio/sfx/heavy_linen_coat_rustle_pan_right.mp3` | 主导听感是近场厚重亚麻衣物摩擦声向右声道平移，脚步声本身很弱（Freesound #369837 + #531013 + #150445） | `site/data/sfx.json`、`site/js/audio.js`、`site/js/games/vr/tongzilou-porch-and-ending.js` |
| `site/audio/sfx/real/water_room_leak.mp3` | `site/audio/sfx/real/bathroom_faucet_drain_then_slow_drips.mp3` | 前后分两段：00:00–00:25 是水龙头大开冲排轰鸣，00:27–00:59 才变成关水后的慢速滴水（Freesound #383472 (CC0)） | 未接入运行时 |
| `site/audio/sfx/real/music_box_wind.mp3` | `site/audio/sfx/real/music_box_ratchet_wind_with_chimes.mp3` | 拧八音盒发条棘轮的同时全程伴随明亮音齿叮咚响声，不是纯机械上发条声（Freesound #760760 (CC0)） | 未接入运行时 |
| `site/audio/sfx/yq_hiss.mp3` | `site/audio/sfx/synth_raw_highpass_white_noise_burst.mp3` | 2 秒未经修饰的高通白噪声突发硬切片段（代码合成） | `site/js/audio.js (EXTRA.yq_hiss)`、`site/js/yinqi.js` |
| `site/audio/games/rollcall/air.mp3` | `site/audio/games/rollcall/outdoor_light_rain_distant_traffic_loop.mp3` | 19.5 秒室外小雨淅沥夹杂远处街道车流声，不是室内空教室空气声（小游戏《晚自习点名》环境轨） | `site/js/games/vr/rollcall3d.js` |

## 五、本分支同批新增的纯净物理拟音与扩充库位置

1. **已直接放入 `site/audio/sfx/real/` 的 9 条长镜头纯物理恐怖拟音母带**（零正常人声、零合成振荡器，响度与构成详见 `site/audio/sfx/real/manifest_new_physical_horror_9.json`，未接入 JS 代码）：
   - `site/audio/sfx/real/wraith_blackout_breaker_shriek.mp3`（4.49 s，跳闸断电 → 220 ms 真空死寂 → 楼梯井真女声长啸）
   - `site/audio/sfx/real/barefoot_halt_wet_drag_corridor_long.mp3`（14.84 s，暗廊赤脚逼近、两次长死寂停顿与浸水麻衣拖行）
   - `site/audio/sfx/real/heavy_corridor_drag_and_barefoot_halt_long.mp3`（13.64 s，水泥窄廊重物与湿裙长拖行 → 突兀驻足 → 贴身赤脚跟步）
   - `site/audio/sfx/real/stairwell_bare_limb_climb_halt_long.mp3`（12.64 s，水泥楼梯间赤手赤脚四肢攀爬、半层平台死寂停顿与急扑）
   - `site/audio/sfx/real/bixian_slow_circle_to_frantic_rip_long.mp3`（13.24 s，笔仙纸面慢划、诡异停笔 → 失控狂划 → 撕裂崩断硬切）
   - `site/audio/sfx/real/bixian_ear_phantom_pen_and_cap_long.mp3`（11.44 s，右耳盲区衣袖轻擦、三段慢划停笔与双响按笔帽）
   - `site/audio/sfx/real/door_stealth_knock_handle_rattle_slam_pound_long.mp3`（14.84 s，隔门试探轻叩、探锁孔慢压门把 → 2.25 s 死寂 → 猛拽锁死门把、重钢门摔合落锁与沉重狂砸）
   - `site/audio/sfx/real/corridor_relay_cascade_musicbox_shatter_long.mp3`（13.53 s，长廊老开关由远及近逐盏跳灭、卡壳八音盒掐断 → 1.86 s 全黑真空 → 玻璃开裂爆碎）
   - `site/audio/sfx/real/dark_washroom_drip_and_distant_barefoot_loop.mp3`（14.03 s，暗廊水房错落漏水、老木框微响与远处赤脚停顿潜伏无缝循环）
2. **外网已核验 101 条开源真实录音扩充清单与本地一键拉取脚本**：见 `docs/expanded-sfx-catalog.md`、`tools/sound/expanded_sfx_verified_81.json` 与 `tools/sound/pull_and_master_momo_sfx.py`。
