# Momo & Motions 外网已核验开源实录音效扩充总表（81 条单曲 + 3 套扩展包 = 101 条音源）

- **核验日期**：2026-12-27
- **仓库去重**：已与 `Momo/site/CREDITS.md` 及 `site/audio/sfx/real/manifest.json` 现有 133 个音源 ID 全量比对，**0 重复**。
- **版权纯净度**：58 条 `CC0 1.0` 免署名公共领域 + 23 条 `CC BY 3.0/4.0` 标准署名许可；已人工剔除全部 `CC BY-NC` 非商用限制条目、压电接触麦电锯轰鸣条目与合成器假音效。

## 赤脚与潜行步态（8 条）

- **`barefoot_wet_tile_walk`** (Freesound `338106`, `CC0 1.0`, 18.69s, 作者 `SpliceSound`, 设备: Studio Foley Mic (WAV master))
  - 场景用途：第五幕水房外/积水走廊：湿赤脚踩在冷瓷砖上的黏腻拍击与揭脚声
  - 处理建议：highpass 55 Hz, 按单步或 3-4 步慢走切段 + 长死寂留白
  - 源站链接：https://freesound.org/people/SpliceSound/sounds/338106/
- **`barefoot_wood_slow_stalk`** (Freesound `369641`, `CC0 1.0`, 26.14s, 作者 `SpliceSound`, 设备: Studio Foley Mic (Pack #20791))
  - 场景用途：直播间身后/室内潜行：极慢步频的赤脚逼近，步间自然停顿清晰
  - 处理建议：highpass 55 Hz, 原速 1.0x 直接切取 12-16s 长句
  - 源站链接：https://freesound.org/people/SpliceSound/sounds/369641/
- **`barefoot_wood_medium_approach`** (Freesound `369640`, `CC0 1.0`, 20.24s, 作者 `SpliceSound`, 设备: Studio Foley Mic (Pack #20791))
  - 场景用途：中距离巡逻逼近：比慢步更紧迫的赤脚连续踏地
  - 处理建议：highpass 55 Hz, 保留自然动态峰值
  - 源站链接：https://freesound.org/people/SpliceSound/sounds/369640/
- **`barefoot_wood_sprint`** (Freesound `369639`, `CC0 1.0`, 16.44s, 作者 `SpliceSound`, 设备: Studio Foley Mic (Pack #20791))
  - 场景用途：真门前最后冲刺/回头扑杀前：赤脚突然爆发狂奔（无鞋底声）
  - 处理建议：highpass 60 Hz, momentary_max -16 LUFS
  - 源站链接：https://freesound.org/people/SpliceSound/sounds/369639/
- **`barefoot_sole_scuffs_peels`** (Freesound `369642`, `CC0 1.0`, 40.88s, 作者 `SpliceSound`, 设备: Studio Foley Mic (Pack #20791))
  - 场景用途：赤脚停顿中的微动作：脚掌在地面缓慢搓擦、重心转移与皮肉微揭
  - 处理建议：只取后半段 Scuffs 脚掌搓擦切片，剔除前面 Jumps 跳跃段 ⚠️ **含跳跃落地段，需仅裁取 Scuffs 脚掌擦地切片**
  - 源站链接：https://freesound.org/people/SpliceSound/sounds/369642/
- **`barefoot_parquet_creak_walk`** (Freesound `205835`, `CC0 1.0`, 44.99s, 作者 `Yuval`, 设备: Primo EM172 -> Sony PCM-M10)
  - 场景用途：高灵敏度电容麦实录：赤脚脚跟落点与老地板轻微形变细节极丰富
  - 处理建议：highpass 50 Hz, 45 秒长母带可切多组不重复慢步
  - 源站链接：https://freesound.org/people/Yuval/sounds/205835/
- **`barefoot_hard_tile_fast_chase`** (Freesound `197401`, `CC0 1.0`, 22.28s, 作者 `SpliceSound`, 设备: Studio Foley Mic (WAV master))
  - 场景用途：筒子楼水磨石/硬地砖走廊开追：脆亮的裸足高速拍击地面
  - 处理建议：highpass 60 Hz, 送入运行时 1.18s 楼道混响总线
  - 源站链接：https://freesound.org/people/SpliceSound/sounds/197401/
- **`stealth_sock_steps_outside_door`** (Freesound `864782`, `CC0 1.0`, 8.6s, 作者 `IENBA`, 设备: Close Foley Mic (WAV master))
  - 场景用途：自习室门外/同桌盲区：极轻的布袜软底慢走，分不清是错觉还是有人
  - 处理建议：highpass 65 Hz, 保留极低底噪
  - 源站链接：https://freesound.org/people/IENBA/sounds/864782/
## 重物与躯体拖行（7 条）

- **`heavy_body_tarp_drag_concrete`** (Freesound `44407`, `CC BY 4.0`, 79.55s, 作者 `bennychico11`, 设备: Foley Stage Mic (AIFF master))
  - 场景用途：顶级躯体拖行母带：装满重沙袋的粗帆布在水泥地上缓慢长距离拖拉（近 80 秒纯物理零人声）
  - 处理建议：highpass 45 Hz, 可切出多段 8-15 秒长拖行，与赤脚停顿交替编排
  - 源站链接：https://freesound.org/people/bennychico11/sounds/44407/
- **`cinderblock_halting_drag_concrete`** (Freesound `578489`, `CC0 1.0`, 10.07s, 作者 `PostProdDog`, 设备: Zoom H4n Pro Stereo)
  - 场景用途：水泥窄廊僵硬重拖：先一卡一顿地发力、随后沉重粗粝地刮过水泥地面
  - 处理建议：highpass 45 Hz, lowpass 5500 Hz 柔化高频砂砾
  - 源站链接：https://freesound.org/people/PostProdDog/sounds/578489/
- **`cinderblock_drag_readjust_concrete`** (Freesound `578487`, `CC0 1.0`, 3.54s, 作者 `PostProdDog`, 设备: Zoom H4n Pro Stereo)
  - 场景用途：短促拖拉—停顿换劲—再拖：适合转角处窥探前的最后一下拖步
  - 处理建议：highpass 45 Hz, 原速直出
  - 源站链接：https://freesound.org/people/PostProdDog/sounds/578487/
- **`heavy_body_drag_concrete_clean_cut`** (Freesound `578492`, `CC0 1.0`, 31.86s, 作者 `PostProdDog`, 设备: Zoom H4n Pro Stereo)
  - 场景用途：沉重衣物包裹躯体在水泥地拖擦（质感极厚重）
  - 处理建议：必须按包络裁掉录音师用力闷哼片段，仅取纯水泥织物拖擦段 ⚠️ **原片局部含拟音师发力闷哼声，入库前须切片剔除人声段**
  - 源站链接：https://freesound.org/people/PostProdDog/sounds/578492/
- **`wood_crate_drag_concrete`** (Freesound `690010`, `CC0 1.0`, 4.09s, 作者 `matth3wc04`, 设备: Field Recorder (Pack #38613))
  - 场景用途：楼上/隔壁房间沉重木箱在水泥地挪动堵门声
  - 处理建议：lowpass 3800 Hz 作为隔墙或低频厚重层叠底
  - 源站链接：https://freesound.org/people/matth3wc04/sounds/690010/
- **`heavy_fabric_carpet_drag_thud`** (Freesound `594657`, `CC BY 4.0`, 38.09s, 作者 `Edelhanie`, 设备: Zoom H6 Stereo)
  - 场景用途：厚重浸水麻裙/织物闷实拖地摩擦层
  - 处理建议：仅裁取纯拖步摩擦段（避开跳跃落地段） ⚠️ **需剔除后段 jumping 闷响，仅保留连续织物拖地段**
  - 源站链接：https://freesound.org/people/Edelhanie/sounds/594657/
- **`heavy_sack_drop_concrete`** (Freesound `545476`, `CC BY 4.0`, 19.01s, 作者 `IENBA`, 设备: Foley Mic (WAV master))
  - 场景用途：软重物/躯体从高处或楼梯跌落水泥地面的沉闷肉感坠地声
  - 处理建议：highpass 35 Hz, 按单次坠落切段
  - 源站链接：https://freesound.org/people/IENBA/sounds/545476/
## 楼梯与墙面刮擦（12 条）

- **`concrete_stairwell_three_flights`** (Freesound `118041`, `CC0 1.0`, 44.6s, 作者 `G.Lamont`, 设备: Portable Stereo Recorder (WAV))
  - 场景用途：六层筒子楼真实三层水泥楼梯间连贯上下楼声与天然混响场
  - 处理建议：highpass 50 Hz, 可提取真实水泥楼道空间步点
  - 源站链接：https://freesound.org/people/G.Lamont/sounds/118041/
- **`creaky_wood_stairs_climb`** (Freesound `51150`, `CC0 1.0`, 8.26s, 作者 `RutgerMuller`, 设备: Sennheiser ME66 -> Edirol R-1)
  - 场景用途：老木阶梯受压时的干涩木筋吱呀与细微开裂声
  - 处理建议：highpass 65 Hz, 可叠在赤脚攀爬下层增加建筑腐朽感
  - 源站链接：https://freesound.org/people/RutgerMuller/sounds/51150/
- **`reverberant_hall_stairs_slow`** (Freesound `87521`, `CC BY 4.0`, 17.75s, 作者 `dobroide`, 设备: Olympus LS-10 Stereo)
  - 场景用途：深天井高混响楼道里不紧不慢一步步上楼的压迫回声
  - 处理建议：highpass 60 Hz, 天然混响无需再加叠混响
  - 源站链接：https://freesound.org/people/dobroide/sounds/87521/
- **`old_apartment_stairs_creak_down`** (Freesound `350896`, `CC0 1.0`, 31.5s, 作者 `thaighaudio`, 设备: Field Stereo Recorder)
  - 场景用途：老旧居民楼从上一层顺着吱呀楼梯慢慢走下来的声音
  - 处理建议：highpass 55 Hz, 取慢速停顿段
  - 源站链接：https://freesound.org/people/thaighaudio/sounds/350896/
- **`close_wood_stairs_creak_clean`** (Freesound `553210`, `CC0 1.0`, 19.99s, 作者 `NachtmahrTV`, 设备: Close Condenser Mic (WAV))
  - 场景用途：极干净无底噪的近场台阶受重木响，适合精准切片定位
  - 处理建议：highpass 60 Hz
  - 源站链接：https://freesound.org/people/NachtmahrTV/sounds/553210/
- **`cloth_sleeve_wall_brush`** (Freesound `266593`, `CC BY 3.0`, 1.36s, 作者 `SocializedArtist45`, 设备: Close Mic (WAV))
  - 场景用途：转角探头/贴背盲区：粗布衣袖快速擦过肩后或墙沿
  - 处理建议：highpass 140 Hz, 右耳或侧后方近场定位
  - 源站链接：https://freesound.org/people/SocializedArtist45/sounds/266593/
- **`fingernails_scratch_wood_door`** (Freesound `786915`, `CC0 1.0`, 30.09s, 作者 `adaws05`, 设备: Air Condenser Mic (Non-Piezo))
  - 场景用途：彻底替代原仓库电锯味压电麦 contact_mic_guttural_beast_growl：真实空气麦录制的指甲在木门板上缓慢抓挠
  - 处理建议：highpass 110 Hz, 切取缓慢不规则抓门片段
  - 源站链接：https://freesound.org/people/adaws05/sounds/786915/
- **`fingernails_scratch_dry_skin`** (Freesound `862070`, `CC BY 4.0`, 6.49s, 作者 `Valerie-Vivegnis`, 设备: Zoom H1essential 32-bit float)
  - 场景用途：贴耳生理不适质感：干枯指甲在皮肤上缓慢抓刮的极近场ASMR
  - 处理建议：highpass 150 Hz, 零混响干声近耳播放
  - 源站链接：https://freesound.org/people/Valerie-Vivegnis/sounds/862070/
- **`rough_wall_hand_fabric_drag`** (Freesound `223790`, `CC0 1.0`, 42.5s, 作者 `tedlundwall`, 设备: Sennheiser MKH 416 Shotgun Mic)
  - 场景用途：替代原火车轰鸣感 heavy_cart_rumble_concrete_roll：黑暗中扶着粗糙水泥砖灰墙一路摸索拖行
  - 处理建议：highpass 120 Hz, 随走廊声像移动
  - 源站链接：https://freesound.org/people/tedlundwall/sounds/223790/
- **`finger_slow_squeak_glass`** (Freesound `320912`, `CC0 1.0`, 46.94s, 作者 `mickdow`, 设备: 48kHz / 24-bit Condenser)
  - 场景用途：窗玻璃/镜面手指干涩滑擦（47 秒多条不同力度实录）
  - 处理建议：仅挑选低沉短促的自然摩擦段，避开卡通长滑音段 ⚠️ **作者注明含自然款与夸张滑音款，严禁取用像气球的夸张长滑音段**
  - 源站链接：https://freesound.org/people/mickdow/sounds/320912/
- **`glass_rub_friction_clean`** (Freesound `119916`, `CC0 1.0`, 13.55s, 作者 `ftpalad`, 设备: Close Mic)
  - 场景用途：水房镜子/窗户轻微擦拭异响
  - 处理建议：highpass 160 Hz, 取最轻的 0.6s 微擦声
  - 源站链接：https://freesound.org/people/ftpalad/sounds/119916/
- **`wet_towel_glass_eerie_drag`** (Freesound `711205`, `CC BY 4.0`, 88.42s, 作者 `be-steele`, 设备: Field Recording (WaveLab stretched))
  - 场景用途：超低频玻璃共振铺底备选
  - 处理建议：原作者已在 WaveLab 做过拉伸，仅宜 -24dB 极弱垫底，不宜做前景拟音 ⚠️ **原作者做过时间拉伸处理，前景拟音优先用原速母带**
  - 源站链接：https://freesound.org/people/be-steele/sounds/711205/
## 老房门与锈铰链（9 条）

- **`door_wood_squeak_slow_close`** (Freesound `216877`, `CC0 1.0`, 2.96s, 作者 `CastIronCarousel`, 设备: Studio Stereo Mic (WAV))
  - 场景用途：走廊尽头某扇房门在无人处自己缓缓合拢的细微铰链声
  - 处理建议：highpass 70 Hz, 零变调原速使用
  - 源站链接：https://freesound.org/people/CastIronCarousel/sounds/216877/
- **`door_heavy_hinge_groan_open`** (Freesound `273466`, `CC0 1.0`, 6.48s, 作者 `jemburyturner`, 设备: Sennheiser MKH 416 -> Sound Devices 552)
  - 场景用途：专业影视同期设备录制：沉重老门推开时长达 6.5 秒的吃力木铰链呻吟（替代原卷帘门假素材）
  - 处理建议：highpass 55 Hz, 完美适配第五幕真门发黏慢推
  - 源站链接：https://freesound.org/people/jemburyturner/sounds/273466/
- **`door_creak_close_and_latch_slam`** (Freesound `393799`, `CC0 1.0`, 5.01s, 作者 `HowardV`, 设备: Blue Yeti Raw Quiet Workshop)
  - 场景用途：一镜到底实录：门先慢吱呀合拢，最后一下干脆锁舌咔哒关死
  - 处理建议：highpass 55 Hz, 干声极净
  - 源站链接：https://freesound.org/people/HowardV/sounds/393799/
- **`door_rusty_metal_clasp_commons`** (Wikimedia Commons `File:Rusty_metal_door_clasp_02.ogg`, `CC0 1.0`, 24.0s, 作者 `stephan (PDSounds #114)`, 设备: Stereo Field Recorder (227kbps OGG))
  - 场景用途：地下室/天台老锈铁门铁搭扣与生锈插销干涩拉扯声
  - 处理建议：highpass 65 Hz, 24 秒内含多次不同铁扣卡涩切片
  - 源站链接：https://commons.wikimedia.org/wiki/File:Rusty_metal_door_clasp_02.ogg
- **`door_squeak_open_close_commons`** (Wikimedia Commons `File:Squeaky_door.ogg`, `CC0 1.0`, 8.5s, 作者 `leonmire (PDSounds #505)`, 设备: Mono Field Mic)
  - 场景用途：旧居民楼木房门推开又合上的自然日常吱呀声
  - 处理建议：highpass 75 Hz
  - 源站链接：https://commons.wikimedia.org/wiki/File:Squeaky_door.ogg
- **`door_rusty_metal_creak_contact`** (Freesound `733838`, `CC0 1.0`, 192.04s, 作者 `Salomé_Lubczanski`, 设备: Korg CM-100 + Sound Devices MixPre-6 II)
  - 场景用途：3 分多钟锈铁门内部金属扭曲共振素材库（贴门听门板内部受力）
  - 处理建议：因系接触麦录制，须做 highpass 120 Hz + lowpass 4500 Hz 滤除接触麦低频轰鸣后与空气麦叠层 ⚠️ **接触式麦克风录制，不可单独全频段直放，须高通滤除低频嗡声后做叠层**
  - 源站链接：https://freesound.org/people/Salom%C3%A9_Lubczanski/sounds/733838/
- **`door_metal_slam_empty_stairwell`** (Freesound `362256`, `CC0 1.0`, 6.22s, 作者 `DSOADigital`, 设备: Stereo Stairwell Recording (WAV))
  - 场景用途：某层楼突然传来铁防盗门在空水泥楼梯井里轰然摔上的天然远距巨响
  - 处理建议：highpass 38 Hz, 保留完整 6 秒天然楼梯井尾响
  - 源站链接：https://freesound.org/people/DSOADigital/sounds/362256/
- **`door_steel_slam_heavy_reverb`** (Freesound `570004`, `CC0 1.0`, 6.94s, 作者 `Sheyvan`, 设备: Sennheiser MKH 416 -> Sound Devices MixPre-3)
  - 场景用途：逃入真门/退路封死：影视级重钢门震耳摔合与深沉走廊回荡
  - 处理建议：highpass 35 Hz, 零延迟裁齐起音 (<2ms)
  - 源站链接：https://freesound.org/people/Sheyvan/sounds/570004/
- **`door_heavy_metal_hallway_slam`** (Freesound `52807`, `CC BY 3.0`, 38.87s, 作者 `firefreak`, 设备: Stereo Boundary/Wall Mics)
  - 场景用途：贴近走廊墙壁拾音的多组重型铁门开关与锁舌撞击
  - 处理建议：按单次开关切片使用
  - 源站链接：https://freesound.org/people/firefreak/sounds/52807/
## 锁具链条与拍门（8 条）

- **`door_handle_stealth_turn`** (Freesound `213998`, `CC0 1.0`, 1.79s, 作者 `FenrirFangs`, 设备: Tascam DR-07 Mk.II)
  - 场景用途：安静看直播时身后房门把手突然被慢慢压下又松开
  - 处理建议：highpass 75 Hz
  - 源站链接：https://freesound.org/people/FenrirFangs/sounds/213998/
- **`door_locked_handle_frantic_rattle`** (Freesound `235473`, `CC0 1.0`, 7.21s, 作者 `jcdecha`, 设备: Stereo Recorder (WAV))
  - 场景用途：门反锁后门外疯狂连续拧拽摇晃门把手试图闯入（7.2 秒高张力实录）
  - 处理建议：highpass 65 Hz, 前置 2 秒绝对死寂压迫感极强
  - 源站链接：https://freesound.org/people/jcdecha/sounds/235473/
- **`door_metal_deadbolt_lock_unlock`** (Freesound `873133`, `CC0 1.0`, 1.6s, 作者 `loganzsound`, 设备: AT ATR6550x -> Zoom H1n (RX11 cleaned))
  - 场景用途：iZotope RX11 降噪处理的超净金属防盗锁舌咔哒落锁与退锁
  - 处理建议：原片已降噪，直出即可
  - 源站链接：https://freesound.org/people/loganzsound/sounds/873133/
- **`door_key_insert_and_turn_lock`** (Freesound `347153`, `CC0 1.0`, 3.64s, 作者 `Mediaman57`, 设备: Sony Mini-Disc Stereo (44.1k/16b))
  - 场景用途：深夜有人在门外拿钥匙摸索插进你的锁眼并拧开锁芯
  - 处理建议：highpass 90 Hz
  - 源站链接：https://freesound.org/people/Mediaman57/sounds/347153/
- **`door_key_echo_unlock_and_creak`** (Freesound `423822`, `CC BY 4.0`, 14.91s, 作者 `crazymonke9`, 设备: Stereo Room Mic (WAV))
  - 场景用途：15 秒完整叙事长镜头：钥匙插金属锁孔拧动 → 门吱呀推开 → 停顿 → 关门
  - 处理建议：highpass 65 Hz, 完整叙事无需拼贴
  - 源站链接：https://freesound.org/people/crazymonke9/sounds/423822/
- **`door_security_chain_slide_lock`** (Freesound `555144`, `CC BY 4.0`, 1.03s, 作者 `F.M.Audio`, 设备: Zoom H4n Pro)
  - 场景用途：老防盗门安全挂链滑入锁槽挂上（极具中式老居民楼生活实感）
  - 处理建议：highpass 100 Hz
  - 源站链接：https://freesound.org/people/F.M.Audio/sounds/555144/
- **`door_security_chain_rattle_pull`** (Freesound `23525`, `CC BY 3.0`, 18.67s, 作者 `Percy Duke`, 设备: Close Stereo Mic)
  - 场景用途：门开了条缝被防盗链卡住、门外伸手猛拽铁链哗啦撞击
  - 处理建议：highpass 90 Hz, 切取绷紧撞击段
  - 源站链接：https://freesound.org/people/Percy%20Duke/sounds/23525/
- **`door_wood_tap_escalate_to_pound`** (Freesound `186518`, `CC0 1.0`, 39.26s, 作者 `ragamuffin`, 设备: Zoom H4n 96kHz/24-bit (<1m inside door))
  - 场景用途：门内 1 米实录：同一扇门从礼貌轻敲一步步升级成重拳砸门的完整梯度库
  - 处理建议：highpass 40 Hz, 按烈度切为 4 档渐进敲门
  - 源站链接：https://freesound.org/people/ragamuffin/sounds/186518/
## 水管漏水与暗廊空间（12 条）

- **`pipe_apartment_water_hammer_distant`** (Freesound `193765`, `CC BY 4.0`, 16.95s, 作者 `dheming`, 设备: CAD E100S -> Marantz PMD661)
  - 场景用途：彻底替代原仓库刹车嘶声假素材 hydraulic_valve_hiss_squeak_1：真实老楼隔墙传来的水管水锤咚咚震颤
  - 处理建议：highpass 35 Hz, 极度贴合老筒子楼深夜冷场异响
  - 源站链接：https://freesound.org/people/dheming/sounds/193765/
- **`pipe_metal_hit_contact_resonance`** (Freesound `199641`, `CC BY 3.0`, 39.16s, 作者 `qubodup`, 设备: Contact Mic -> Zoom H2 (FLAC))
  - 场景用途：老楼上下层顺着铁水管传导过来的诡异敲管声
  - 处理建议：highpass 80 Hz, lowpass 5000 Hz
  - 源站链接：https://freesound.org/people/qubodup/sounds/199641/
- **`pipe_metal_radiator_taps`** (Freesound `318928`, `CC BY 4.0`, 14.75s, 作者 `InspectorJ`, 设备: Stereo Condenser (WAV))
  - 场景用途：手指在老式金属暖气片/立管上试探性叩击回响
  - 处理建议：highpass 70 Hz
  - 源站链接：https://freesound.org/people/InspectorJ/sounds/318928/
- **`pipe_metal_single_clang`** (Freesound `406555`, `CC0 1.0`, 0.62s, 作者 `Anthousai`, 设备: Tascam DR-40)
  - 场景用途：暗廊远端冷不丁一声铁管磕碰声
  - 处理建议：送入楼道混响远端定位
  - 源站链接：https://freesound.org/people/Anthousai/sounds/406555/
- **`water_drip_ceramic_sink_sparse`** (Freesound `847083`, `CC BY 4.0`, 86.95s, 作者 `Funkelfang`, 设备: Tascam DR-05 Stereo)
  - 场景用途：替代原淋浴白噪假素材 bathroom_shower_wash_splash_hiss_loop：安静瓷砖公共水房水槽里极干净的慢速滴水（87 秒）
  - 处理建议：highpass 120 Hz, 2.0s 等功率交叉淡化做无缝循环
  - 源站链接：https://freesound.org/people/Funkelfang/sounds/847083/
- **`water_drip_bucket_echo`** (Freesound `199515`, `CC BY 4.0`, 87.75s, 作者 `everythingsounds`, 设备: Zoom H4n Bucket Foley)
  - 场景用途：楼道接水铁桶/塑料桶内带空腔回声的漏水声（建议仅切单滴，避开整段循环）
  - 处理建议：仅切单滴与其他环境混用 ⚠️ **评论区提示某第三方爵士曲曾采样该录音注册 YouTube ContentID，主播实况向项目优先用 #847083**
  - 源站链接：https://freesound.org/people/everythingsounds/sounds/199515/
- **`amb_apartment_deep_vent_tone`** (Freesound `503255`, `CC0 1.0`, 185.41s, 作者 `Kinoton`, 设备: Neumann TLM 103 MS -> Sound Devices MixPre-6)
  - 场景用途：彻底替代原飞机轰鸣+叹气假底噪 heavy_turbine_vent_drone_with_human_sigh_loop：Neumann TLM103 录制的深沉公寓楼道空气声
  - 处理建议：切 30s 做 2.5s 无缝循环，游戏内按 -26 LUFS 轻铺
  - 源站链接：https://freesound.org/people/Kinoton/sounds/503255/
- **`amb_corridor_hollow_wind_loop`** (Freesound `558840`, `CC0 1.0`, 140.0s, 作者 `Kinoton`, 设备: Professional Stereo Field Rig)
  - 场景用途：第五幕六楼长走廊：尽头破窗灌入楼道的阴冷空腔穿堂风
  - 处理建议：切 28s 做 2.5s 交叉淡化循环
  - 源站链接：https://freesound.org/people/Kinoton/sounds/558840/
- **`amb_door_gap_low_wind_whistle`** (Freesound `815100`, `CC0 1.0`, 198.6s, 作者 `Kinoton`, 设备: Sony PCM-D100 XY Stereo)
  - 场景用途：假门门缝外低沉凄厉的穿门缝细风声，无需任何合成器就自带似哭非哭的物理恐怖感
  - 处理建议：highpass 60 Hz, 2.5s 交叉淡化循环
  - 源站链接：https://freesound.org/people/Kinoton/sounds/815100/
- **`amb_small_apartment_quiet_night`** (Freesound `860933`, `CC0 1.0`, 110.43s, 作者 `artemditkovsky`, 设备: Zoom H6 Stereo)
  - 场景用途：自习直播间深夜纯净室内空气底噪（作者明确核验无任何说话、脚步或家电开关杂音）
  - 处理建议：切 24s 无缝循环，让直播间断乐后的死寂不是数字零
  - 源站链接：https://freesound.org/people/artemditkovsky/sounds/860933/
- **`floorboard_continuous_weight_creak`** (Freesound `101381`, `CC BY 4.0`, 58.25s, 作者 `Benboncan`, 设备: Rode NTG-2 -> Fel Preamp -> Zoom H2)
  - 场景用途：「你身后」视角：没有脚步声，只有椅子后方地板被什么看不见的重物慢慢压弯的连续吱呀
  - 处理建议：highpass 70 Hz, 58 秒内可切出十余条不同长度微压声
  - 源站链接：https://freesound.org/people/Benboncan/sounds/101381/
- **`wood_beam_single_settle_creak`** (Freesound `506659`, `CC0 1.0`, 1.47s, 作者 `Rudmer_Rotteveel`, 设备: Professional Foley Rig (WAV))
  - 场景用途：死寂停顿间隙突发的单声老木框/衣柜门冷缩脆响
  - 处理建议：highpass 75 Hz
  - 源站链接：https://freesound.org/people/Rudmer_Rotteveel/sounds/506659/
## 电路开关与日光灯（5 条）

- **`elec_mains_60hz_transformer_hum`** (Freesound `733738`, `CC0 1.0`, 5.45s, 作者 `chungus43A`, 设备: 48kHz / 16-bit Stereo Recording)
  - 场景用途：替代原电贝斯假素材 electric_bass_plucked_notes_amp_hum_loop：真实老镇流器/配电箱电网低频嗡鸣
  - 处理建议：1.2s 等功率交叉淡化循环，按距离衰减挂在 4楼/6楼故障灯下
  - 源站链接：https://freesound.org/people/chungus43A/sounds/733738/
- **`elec_fluorescent_tube_turnon_buzz`** (Freesound `253978`, `CC BY 3.0`, 1.34s, 作者 `kwahmah_02`, 设备: 44.1kHz / 16-bit Mono)
  - 场景用途：走廊声控灯/老灯管突然通电亮起那一下的镇流器短促嗡震
  - 处理建议：highpass 50 Hz
  - 源站链接：https://freesound.org/people/kwahmah_02/sounds/253978/
- **`elec_wall_rocker_switch_click`** (Freesound `868099`, `CC0 1.0`, 0.41s, 作者 `SiriusS19YT`, 设备: Quiet Room Cleaned Stereo WAV)
  - 场景用途：直播间灯突然被关掉/身后有人按墙上跷板开关的清脆啪嗒声
  - 处理建议：裁齐零延迟起音
  - 源站链接：https://freesound.org/people/SiriusS19YT/sounds/868099/
- **`elec_circuit_breaker_panel_clunk`** (Freesound `454590`, `CC0 1.0`, 65.28s, 作者 `clgood`, 设备: Neumann TLM-103 -> Pro Tools (96kHz/32-bit))
  - 场景用途：楼道配电箱双极空气开关跳闸/被人为拉闸的沉重塑料金属弹簧脱扣声（65 秒多力度库）
  - 处理建议：切取最干脆的 3-4 次重型跳闸咔哒声
  - 源站链接：https://freesound.org/people/clgood/sounds/454590/
- **`elec_lightbulb_pop_smash`** (Freesound `148075`, `CC BY 4.0`, 1.7s, 作者 `sandyrb`, 设备: Audio-Technica ATM250 -> Amek Console (48k/24b))
  - 场景用途：头顶声控白炽灯泡过载炸裂的薄玻璃空腔爆碎声（区别于厚窗玻璃碎裂）
  - 处理建议：highpass 90 Hz, 后接绝对真空死寂
  - 源站链接：https://freesound.org/people/sandyrb/sounds/148075/
## 纸笔仪式与老物件（20 条）

- **`ritual_pen_writing_closeup_crisp`** (Freesound `565206`, `CC0 1.0`, 32.78s, 作者 `khenshom`, 设备: Sennheiser MKE600 -> Zoom H5 (48k/24b))
  - 场景用途：超近场枪麦实录：完全无房间人声污染的 33 秒纯净写字声（替代开头混入人声的旧 mechanical_pencil_writing_voice_at_head.mp3）
  - 处理建议：highpass 160 Hz, 可切长短写字与声画错位停笔切片
  - 源站链接：https://freesound.org/people/khenshom/sounds/565206/
- **`ritual_pen_fast_scribble`** (Freesound `365893`, `CC0 1.0`, 11.63s, 作者 `rui_aires`, 设备: Rode NT1000 Studio Condenser (48k/24b))
  - 场景用途：笔仙加速疾书过渡层：Rode 大振膜电容麦录制的急促连笔划纸声
  - 处理建议：highpass 160 Hz
  - 源站链接：https://freesound.org/people/rui_aires/sounds/365893/
- **`ritual_pencil_cardboard_scratch`** (Freesound `320151`, `CC0 1.0`, 30.41s, 作者 `OwlStorm`, 设备: Zoom H4n Stereo)
  - 场景用途：硬纸板/桌垫上重压失控刮写，笔尖几乎划穿纸背的粗粝质感
  - 处理建议：highpass 140 Hz
  - 源站链接：https://freesound.org/people/OwlStorm/sounds/320151/
- **`ritual_marker_heavy_stroke`** (Freesound `337088`, `CC0 1.0`, 14.86s, 作者 `Anthousai`, 设备: Tascam DR-40 (96kHz/24-bit))
  - 场景用途：便利贴怪诗/墙面涂写：粗头记号笔重重划过纸面的涩响
  - 处理建议：highpass 150 Hz
  - 源站链接：https://freesound.org/people/Anthousai/sounds/337088/
- **`ritual_paper_slow_to_fast_tear`** (Freesound `349702`, `CC0 1.0`, 6.7s, 作者 `Mikes-MultiMedia`, 设备: Close Mono Mic)
  - 场景用途：多段不同速度的撕纸裂口声，可用于笔仙仪式失败或日记页被一把撕掉
  - 处理建议：highpass 120 Hz
  - 源站链接：https://freesound.org/people/Mikes-MultiMedia/sounds/349702/
- **`ritual_old_newspaper_crumple`** (Freesound `426429`, `CC0 1.0`, 8.27s, 作者 `dersinnsspace`, 设备: Tascam DR-22WL on Tripod (32-bit))
  - 场景用途：空无一人的桌前，草稿纸被一只看不见的手慢慢攥紧揉成一团（8.3 秒细腻脆响）
  - 处理建议：highpass 120 Hz, 零混响近场
  - 源站链接：https://freesound.org/people/dersinnsspace/sounds/426429/
- **`ritual_notebook_single_page_turn`** (Freesound `860360`, `CC0 1.0`, 0.34s, 作者 `sokworks`, 设备: Zoom H1essential (48k/24b))
  - 场景用途：CC0 免署名干净单次翻页声（可替代旧 CC BY 翻页素材）
  - 处理建议：highpass 120 Hz
  - 源站链接：https://freesound.org/people/sokworks/sounds/860360/
- **`glass_window_knuckle_taps_3types`** (Freesound `658607`, `CC0 1.0`, 23.82s, 作者 `bpwebster`, 设备: 48kHz / 24-bit Mono Cleaned)
  - 场景用途：二楼/六楼窗外鬼叩窗：实录厚玻璃、无阻尼单层老窗玻璃与双层玻璃三种指节轻叩声
  - 处理建议：切取单下或两下慢叩，置于窗侧声像
  - 源站链接：https://freesound.org/people/bpwebster/sounds/658607/
- **`glass_window_rap_single`** (Freesound `869484`, `CC BY 4.0`, 1.28s, 作者 `Spooky-Lukey`, 设备: 48kHz Mono)
  - 场景用途：雨夜窗户突然传来极脆的一记指节敲击
  - 处理建议：highpass 100 Hz
  - 源站链接：https://freesound.org/people/Spooky-Lukey/sounds/869484/
- **`glass_shards_stress_pressure`** (Freesound `802592`, `CC0 1.0`, 47.73s, 作者 `JelloApocalypse`, 设备: 48kHz / 24-bit Close Foley)
  - 场景用途：薄灯罩玻璃片互相挤压崩出细碎裂纹的真实应力声（48 秒素材池）
  - 处理建议：须按作者提示裁除含轻微鼻息的空隙，仅提取纯玻璃崩裂脆响切片 ⚠️ **作者注明部分间隙录到轻微呼吸声，必须只切纯玻璃受压脆响段**
  - 源站链接：https://freesound.org/people/JelloApocalypse/sounds/802592/
- **`glass_bottle_smash_crisp`** (Freesound `41348`, `CC BY 4.0`, 1.03s, 作者 `datasoundsample`, 设备: Sony MD Stereo)
  - 场景用途：水房玻璃瓶碎裂备选
  - 处理建议：注意该采样曾被知名沙盒游戏使用，仅宜叠层混音不宜单独裸放，避免玩家耳熟出戏 ⚠️ **曾被知名游戏广泛采用，按 sound.md 规范禁止单独裸放，仅可做玻璃碎片底层混音**
  - 源站链接：https://freesound.org/people/datasoundsample/sounds/41348/
- **`mech_alarm_clock_ticking_steady`** (Freesound `201194`, `CC BY 4.0`, 20.4s, 作者 `opticalnoise`, 设备: Zoom H1 Stereo)
  - 场景用途：番茄钟倒计时异变/深夜时间静止：真实老发条闹钟滴答走时，可随时一刀硬切停表
  - 处理建议：highpass 160 Hz, 可无缝循环并在惊吓前 0.5s 硬切停摆
  - 源站链接：https://freesound.org/people/opticalnoise/sounds/201194/
- **`mech_musicbox_clock_spring_windup`** (Freesound `171233`, `CC0 1.0`, 13.48s, 作者 `OrbitalChiller`, 设备: 96kHz / 16-bit Stereo)
  - 场景用途：黑暗走廊里有人慢慢拧紧八音盒金属发条的棘轮咬合声（接 music_box_broken 极绝）
  - 处理建议：highpass 140 Hz
  - 源站链接：https://freesound.org/people/OrbitalChiller/sounds/171233/
- **`mech_cassette_deck_buttons_snap`** (Freesound `680832`, `CC0 1.0`, 14.16s, 作者 `not_yr`, 设备: 48kHz / 24-bit Mono)
  - 场景用途：旧回放录像切换/磁带跳停：CC0 免署名的老磁带机机械琴键按下与弹起
  - 处理建议：切单次按键咔哒声替代需署名的旧机械按键声
  - 源站链接：https://freesound.org/people/not_yr/sounds/680832/
- **`mech_vcr_vhs_insert_eject_transport`** (Freesound `856137`, `CC0 1.0`, 393.5s, 作者 `justamudkip`, 设备: DJI Mic -> ocenAudio (6m33s full transport kit))
  - 场景用途：两年前/一年前老回放 VOD 异常：6 分半钟完整老录像机吞带、走带齿轮、快退与退带机械实录库
  - 处理建议：按吃带、快退齿轮声、停机弹出分段裁切入库
  - 源站链接：https://freesound.org/people/justamudkip/sounds/856137/
- **`prop_rotary_phone_pickup_slam`** (Freesound `556495`, `CC0 1.0`, 7.21s, 作者 `cookies+policy`, 设备: Close Antique Prop Mic)
  - 场景用途：筒子楼门卫室/老楼道公用电话：沉重胶木听筒被拿起又狠狠砸回叉簧（带一声金属余铃）
  - 处理建议：highpass 80 Hz
  - 源站链接：https://freesound.org/people/cookies+policy/sounds/556495/
- **`prop_rotary_phone_dial_zero`** (Freesound `556475`, `CC0 1.0`, 2.4s, 作者 `cookies+policy`, 设备: Close Antique Prop Mic)
  - 场景用途：老转盘电话拨到 0 号最长发条回弹脉冲咔哒声
  - 处理建议：highpass 90 Hz
  - 源站链接：https://freesound.org/people/cookies%2Bpolicy/sounds/556475/
- **`prop_rotary_phone_bell_ring_loop`** (Freesound `556499`, `CC0 1.0`, 4.2s, 作者 `cookies+policy`, 设备: Close Antique Prop Mic)
  - 场景用途：断电空走廊里没有插线的老电话突然炸响一声物理双铜铃
  - 处理建议：可切单响或循环，送入远端走廊混响
  - 源站链接：https://freesound.org/people/cookies+policy/sounds/556499/
- **`prop_match_strike_ignite_crisp`** (Freesound `423809`, `CC0 1.0`, 1.23s, 作者 `scalywhale`, 设备: Oktava MK-319 Condenser (44.1k/24b))
  - 场景用途：丢手绢/赛博阴气/全黑断电：大振膜电容麦实录火柴划过砂纸腾起火苗
  - 处理建议：highpass 100 Hz
  - 源站链接：https://freesound.org/people/scalywhale/sounds/423809/
- **`prop_match_ignite_and_sputter_burn`** (Freesound `193301`, `CC BY 4.0`, 7.41s, 作者 `tim.kahn`, 设备: Sennheiser MKH 8060 -> Marantz PMD661 (48k/24b))
  - 场景用途：顶级影视录音师 tim.kahn 录制：极静暗室里火柴划燃、硫磺嘶嘶作响直至火苗熄灭（7.4 秒）
  - 处理建议：highpass 90 Hz, 替代代码白噪合成的旧 synth_noise_wave_splash_whoosh.mp3 / synth_plastic_bag_crinkle_wash.mp3
  - 源站链接：https://freesound.org/s/193301/

## 附：整包拉取扩展音源包（3 套共 20 条）

- **Flickering Fluorescent Lights Pack (2 files, 0:44)** (`CC0 1.0`, 作者 `mmaruska`) — https://freesound.org/people/mmaruska/packs/14254/
  - 含 Lights Flicker On.wav (15s) 与 Lights Flicker on and some electrical Noises.wav (29s)，纯实录故障日光灯管挣扎闪烁。
- **Clocks (ticking) Loopable Pack (6 files, 3:12)** (`CC0 1.0`, 作者 `knufds`) — https://freesound.org/people/knufds/packs/27678/
  - 含 Clock_01..03 (各 45s) 与老式发条计时器实录，全部 CC0 免署名可循环。
- **Light Switches and Pull-Chain Lamps Pack (12 files, 0:08)** (`CC BY 3.0`, 作者 `cbakos`) — https://freesound.org/people/cbakos/packs/3228/
  - 含中国老筒子楼水房/楼道常见的拉线开关慢拉/快拉（PullChainSlowON/OFF）与老墙壁拨片开关全套实录。

## 附：入库署名表（供本地拉取 `real/ext/*.mp3` 后并入 `site/CREDITS.md`）

## 需要署名的扩充实录（CC BY，共 23 条）

| 文件 | 原始录音 | 作者 | 许可 |
|---|---|---|---|
| `real/ext/heavy_body_tarp_drag_concrete.mp3` | "BodyDrag2.aif"，https://freesound.org/people/bennychico11/sounds/44407/ | bennychico11 | CC BY 4.0（https://creativecommons.org/licenses/by/4.0/），已剪辑和统一响度 |
| `real/ext/heavy_fabric_carpet_drag_thud.mp3` | "carpet dragging feet and jumping.wav"，https://freesound.org/people/Edelhanie/sounds/594657/ | Edelhanie | CC BY 4.0（https://creativecommons.org/licenses/by/4.0/），已剪辑和统一响度 |
| `real/ext/heavy_sack_drop_concrete.mp3` | "Heavy Bag Drop"，https://freesound.org/people/IENBA/sounds/545476/ | IENBA | CC BY 4.0（https://creativecommons.org/licenses/by/4.0/），已剪辑和统一响度 |
| `real/ext/reverberant_hall_stairs_slow.mp3` | "20100109.stairs.03.wav"，https://freesound.org/people/dobroide/sounds/87521/ | dobroide | CC BY 4.0（https://creativecommons.org/licenses/by/4.0/），已剪辑和统一响度 |
| `real/ext/cloth_sleeve_wall_brush.mp3` | "Brushing Off Clothes.wav"，https://freesound.org/people/SocializedArtist45/sounds/266593/ | SocializedArtist45 | CC BY 3.0（https://creativecommons.org/licenses/by/3.0/），已剪辑和统一响度 |
| `real/ext/fingernails_scratch_dry_skin.mp3` | "260710- Fingernails Scratching Skin - Close-up Dry Texture"，https://freesound.org/people/Valerie-Vivegnis/sounds/862070/ | Valerie-Vivegnis | CC BY 4.0（https://creativecommons.org/licenses/by/4.0/），已剪辑和统一响度 |
| `real/ext/wet_towel_glass_eerie_drag.mp3` | "Wet Towel on Glass"，https://freesound.org/people/be-steele/sounds/711205/ | be-steele | CC BY 4.0（https://creativecommons.org/licenses/by/4.0/），已剪辑和统一响度 |
| `real/ext/door_heavy_metal_hallway_slam.mp3` | "HeavyMetalDoorOutsideMicsNearWall.wav"，https://freesound.org/people/firefreak/sounds/52807/ | firefreak | CC BY 3.0（https://creativecommons.org/licenses/by/3.0/），已剪辑和统一响度 |
| `real/ext/door_key_echo_unlock_and_creak.mp3` | "Key unlocks a squeaky door, the door opens and gets closed"，https://freesound.org/people/crazymonke9/sounds/423822/ | crazymonke9 | CC BY 4.0（https://creativecommons.org/licenses/by/4.0/），已剪辑和统一响度 |
| `real/ext/door_security_chain_slide_lock.mp3` | "Sliding Closed Door Security Chain 2.wav"，https://freesound.org/people/F.M.Audio/sounds/555144/ | F.M.Audio | CC BY 4.0（https://creativecommons.org/licenses/by/4.0/），已剪辑和统一响度 |
| `real/ext/door_security_chain_rattle_pull.mp3` | "Door Chain.MP3"，https://freesound.org/people/Percy%20Duke/sounds/23525/ | Percy Duke | CC BY 3.0（https://creativecommons.org/licenses/by/3.0/），已剪辑和统一响度 |
| `real/ext/pipe_apartment_water_hammer_distant.mp3` | "Water_Hammer_01.wav"，https://freesound.org/people/dheming/sounds/193765/ | dheming | CC BY 4.0（https://creativecommons.org/licenses/by/4.0/），已剪辑和统一响度 |
| `real/ext/pipe_metal_hit_contact_resonance.mp3` | "Metal Pipe Contact Mic.flac"，https://freesound.org/people/qubodup/sounds/199641/ | qubodup | CC BY 3.0（https://creativecommons.org/licenses/by/3.0/），已剪辑和统一响度 |
| `real/ext/pipe_metal_radiator_taps.mp3` | "Tapping, Metal Radiator, A.wav"，https://freesound.org/people/InspectorJ/sounds/318928/ | InspectorJ | CC BY 4.0（https://creativecommons.org/licenses/by/4.0/），已剪辑和统一响度 |
| `real/ext/water_drip_ceramic_sink_sparse.mp3` | "Water Drip – Leaky Faucet in Ceramic Sink"，https://freesound.org/people/Funkelfang/sounds/847083/ | Funkelfang | CC BY 4.0（https://creativecommons.org/licenses/by/4.0/），已剪辑和统一响度 |
| `real/ext/water_drip_bucket_echo.mp3` | "Cave Drips"，https://freesound.org/people/everythingsounds/sounds/199515/ | everythingsounds | CC BY 4.0（https://creativecommons.org/licenses/by/4.0/），已剪辑和统一响度 |
| `real/ext/floorboard_continuous_weight_creak.mp3` | "Creaking Floorboard.wav"，https://freesound.org/people/Benboncan/sounds/101381/ | Benboncan | CC BY 4.0（https://creativecommons.org/licenses/by/4.0/），已剪辑和统一响度 |
| `real/ext/elec_fluorescent_tube_turnon_buzz.mp3` | "FluorescentBuzz1.wav"，https://freesound.org/people/kwahmah_02/sounds/253978/ | kwahmah_02 | CC BY 3.0（https://creativecommons.org/licenses/by/3.0/），已剪辑和统一响度 |
| `real/ext/elec_lightbulb_pop_smash.mp3` | "LIGHTBULB SMASH 001.wav"，https://freesound.org/people/sandyrb/sounds/148075/ | sandyrb | CC BY 4.0（https://creativecommons.org/licenses/by/4.0/），已剪辑和统一响度 |
| `real/ext/glass_window_rap_single.mp3` | "Window Knock"，https://freesound.org/people/Spooky-Lukey/sounds/869484/ | Spooky-Lukey | CC BY 4.0（https://creativecommons.org/licenses/by/4.0/），已剪辑和统一响度 |
| `real/ext/glass_bottle_smash_crisp.mp3` | "glass shatter.wav"，https://freesound.org/people/datasoundsample/sounds/41348/ | datasoundsample | CC BY 4.0（https://creativecommons.org/licenses/by/4.0/），已剪辑和统一响度 |
| `real/ext/mech_alarm_clock_ticking_steady.mp3` | "Mechanical clock ticking"，https://freesound.org/people/opticalnoise/sounds/201194/ | opticalnoise | CC BY 4.0（https://creativecommons.org/licenses/by/4.0/），已剪辑和统一响度 |
| `real/ext/prop_match_ignite_and_sputter_burn.mp3` | "match strike 05.wav"，https://freesound.org/s/193301/ | tim.kahn | CC BY 4.0（https://creativecommons.org/licenses/by/4.0/），已剪辑和统一响度 |

## 公共领域扩充实录（CC0 1.0，不需要署名，照例注明出处，共 58 条）

| 文件 | 原始录音 | 作者 |
|---|---|---|
| `real/ext/barefoot_wet_tile_walk.mp3` | "Footsteps, barefoot on wet tile.wav"，https://freesound.org/people/SpliceSound/sounds/338106/ | SpliceSound |
| `real/ext/barefoot_wood_slow_stalk.mp3` | "01-27 Footsteps, Wood, Barefoot, Slow Pace.wav"，https://freesound.org/people/SpliceSound/sounds/369641/ | SpliceSound |
| `real/ext/barefoot_wood_medium_approach.mp3` | "01-28 Footsteps, Wood, Barefoot, Medium Pace.wav"，https://freesound.org/people/SpliceSound/sounds/369640/ | SpliceSound |
| `real/ext/barefoot_wood_sprint.mp3` | "01-29 Footsteps, Wood, Barefoot, Running 1.wav"，https://freesound.org/people/SpliceSound/sounds/369639/ | SpliceSound |
| `real/ext/barefoot_sole_scuffs_peels.mp3` | "01-31 Footsteps, Wood, Barefoot, Jumps & Scuffs.wav"，https://freesound.org/people/SpliceSound/sounds/369642/ | SpliceSound |
| `real/ext/barefoot_parquet_creak_walk.mp3` | "footsteps barefoot parquet"，https://freesound.org/people/Yuval/sounds/205835/ | Yuval |
| `real/ext/barefoot_hard_tile_fast_chase.mp3` | "01-12 Footsteps, Tile, Male Barefoot, Fast Pace.wav"，https://freesound.org/people/SpliceSound/sounds/197401/ | SpliceSound |
| `real/ext/stealth_sock_steps_outside_door.mp3` | "Walking In Socks"，https://freesound.org/people/IENBA/sounds/864782/ | IENBA |
| `real/ext/cinderblock_halting_drag_concrete.mp3` | "Dragging a cinderblock across concrete, halting at first, then steady"，https://freesound.org/people/PostProdDog/sounds/578489/ | PostProdDog |
| `real/ext/cinderblock_drag_readjust_concrete.mp3` | "Dragging a Cinderblock on Concrete, Readjust, Drag Some more"，https://freesound.org/people/PostProdDog/sounds/578487/ | PostProdDog |
| `real/ext/heavy_body_drag_concrete_clean_cut.mp3` | "Dragging a body across a concrete floor"，https://freesound.org/people/PostProdDog/sounds/578492/ | PostProdDog |
| `real/ext/wood_crate_drag_concrete.mp3` | "Wooden Crate dragging on Concrete.mp3"，https://freesound.org/people/matth3wc04/sounds/690010/ | matth3wc04 |
| `real/ext/concrete_stairwell_three_flights.mp3` | "Concrete Stairs.WAV"，https://freesound.org/people/G.Lamont/sounds/118041/ | G.Lamont |
| `real/ext/creaky_wood_stairs_climb.mp3` | "Footsteps Wooden Stairs Squeaking 2.wav"，https://freesound.org/people/RutgerMuller/sounds/51150/ | RutgerMuller |
| `real/ext/old_apartment_stairs_creak_down.mp3` | "111614 Walking down creaky apartment stairs 2.wav"，https://freesound.org/people/thaighaudio/sounds/350896/ | thaighaudio |
| `real/ext/close_wood_stairs_creak_clean.mp3` | "Wooden Stairs"，https://freesound.org/people/NachtmahrTV/sounds/553210/ | NachtmahrTV |
| `real/ext/fingernails_scratch_wood_door.mp3` | "Scratching The Door Sound Effect"，https://freesound.org/people/adaws05/sounds/786915/ | adaws05 |
| `real/ext/rough_wall_hand_fabric_drag.mp3` | "Mittens against a brickwall"，https://freesound.org/people/tedlundwall/sounds/223790/ | tedlundwall |
| `real/ext/finger_slow_squeak_glass.mp3` | "Squeak Finger on Glass.wav"，https://freesound.org/people/mickdow/sounds/320912/ | mickdow |
| `real/ext/glass_rub_friction_clean.mp3` | "Glass Squeak Rub"，https://freesound.org/people/ftpalad/sounds/119916/ | ftpalad |
| `real/ext/door_wood_squeak_slow_close.mp3` | "Slow gentle close of squeaky wooden door.wav"，https://freesound.org/people/CastIronCarousel/sounds/216877/ | CastIronCarousel |
| `real/ext/door_heavy_hinge_groan_open.mp3` | "Big door creak.wav"，https://freesound.org/people/jemburyturner/sounds/273466/ | jemburyturner |
| `real/ext/door_creak_close_and_latch_slam.mp3` | "DOOR CREAK CLOSES SLAMS 3.wav"，https://freesound.org/people/HowardV/sounds/393799/ | HowardV |
| `real/ext/door_rusty_metal_clasp_commons.mp3` | "rusty metal door clasp 02"，https://commons.wikimedia.org/wiki/File:Rusty_metal_door_clasp_02.ogg | stephan (PDSounds #114) |
| `real/ext/door_squeak_open_close_commons.mp3` | "squeaky door"，https://commons.wikimedia.org/wiki/File:Squeaky_door.ogg | leonmire (PDSounds #505) |
| `real/ext/door_rusty_metal_creak_contact.mp3` | "Metal door rusty opening/closing - contact mic"，https://freesound.org/people/Salom%C3%A9_Lubczanski/sounds/733838/ | Salomé_Lubczanski |
| `real/ext/door_metal_slam_empty_stairwell.mp3` | "Door Slam"，https://freesound.org/people/DSOADigital/sounds/362256/ | DSOADigital |
| `real/ext/door_steel_slam_heavy_reverb.mp3` | "Metal Door Slam Heavy Reverb 1"，https://freesound.org/people/Sheyvan/sounds/570004/ | Sheyvan |
| `real/ext/door_handle_stealth_turn.mp3` | "door handle 1.wav"，https://freesound.org/people/FenrirFangs/sounds/213998/ | FenrirFangs |
| `real/ext/door_locked_handle_frantic_rattle.mp3` | "Locked_Door_Handle_Rattle_multiple.wav"，https://freesound.org/people/jcdecha/sounds/235473/ | jcdecha |
| `real/ext/door_metal_deadbolt_lock_unlock.mp3` | "Light Metal Deadbolt Lock Unlock"，https://freesound.org/people/loganzsound/sounds/873133/ | loganzsound |
| `real/ext/door_key_insert_and_turn_lock.mp3` | "key unlocking door.wav"，https://freesound.org/people/Mediaman57/sounds/347153/ | Mediaman57 |
| `real/ext/door_wood_tap_escalate_to_pound.mp3` | "door-knock-open-close-wooden_close.wav"，https://freesound.org/people/ragamuffin/sounds/186518/ | ragamuffin |
| `real/ext/pipe_metal_single_clang.mp3` | "hit - metallic - metal pipe 02.wav"，https://freesound.org/people/Anthousai/sounds/406555/ | Anthousai |
| `real/ext/amb_apartment_deep_vent_tone.mp3` | "Room Tone, Deep Ventilation"，https://freesound.org/people/Kinoton/sounds/503255/ | Kinoton |
| `real/ext/amb_corridor_hollow_wind_loop.mp3` | "Room Tone, Corridor, Howling Wind"，https://freesound.org/people/Kinoton/sounds/558840/ | Kinoton |
| `real/ext/amb_door_gap_low_wind_whistle.mp3` | "Low Wind Howling Indoor"，https://freesound.org/people/Kinoton/sounds/815100/ | Kinoton |
| `real/ext/amb_small_apartment_quiet_night.mp3` | "Room Tone Small Apartment"，https://freesound.org/people/artemditkovsky/sounds/860933/ | artemditkovsky |
| `real/ext/wood_beam_single_settle_creak.mp3` | "Wood Creak Single V4"，https://freesound.org/people/Rudmer_Rotteveel/sounds/506659/ | Rudmer_Rotteveel |
| `real/ext/elec_mains_60hz_transformer_hum.mp3` | "60Hz mains hum sound 2"，https://freesound.org/people/chungus43A/sounds/733738/ | chungus43A |
| `real/ext/elec_wall_rocker_switch_click.mp3` | "Room Light Switch Click"，https://freesound.org/people/SiriusS19YT/sounds/868099/ | SiriusS19YT |
| `real/ext/elec_circuit_breaker_panel_clunk.mp3` | "Circuit Breaker handling noise mechanical rattle.wav"，https://freesound.org/people/clgood/sounds/454590/ | clgood |
| `real/ext/ritual_pen_writing_closeup_crisp.mp3` | "Pen or marker writing on paper - close up"，https://freesound.org/people/khenshom/sounds/565206/ | khenshom |
| `real/ext/ritual_pen_fast_scribble.mp3` | "writing_pen.aif"，https://freesound.org/people/rui_aires/sounds/365893/ | rui_aires |
| `real/ext/ritual_pencil_cardboard_scratch.mp3` | "Pencil Scratch 1"，https://freesound.org/people/OwlStorm/sounds/320151/ | OwlStorm |
| `real/ext/ritual_marker_heavy_stroke.mp3` | "writing - sharpie 01.wav"，https://freesound.org/people/Anthousai/sounds/337088/ | Anthousai |
| `real/ext/ritual_paper_slow_to_fast_tear.mp3` | "paper tearing rip.mp3"，https://freesound.org/people/Mikes-MultiMedia/sounds/349702/ | Mikes-MultiMedia |
| `real/ext/ritual_old_newspaper_crumple.mp3` | "Paper crumple.wav"，https://freesound.org/people/dersinnsspace/sounds/426429/ | dersinnsspace |
| `real/ext/ritual_notebook_single_page_turn.mp3` | "Page Turn"，https://freesound.org/people/sokworks/sounds/860360/ | sokworks |
| `real/ext/glass_window_knuckle_taps_3types.mp3` | "Tapping on window - 3 types.WAV"，https://freesound.org/people/bpwebster/sounds/658607/ | bpwebster |
| `real/ext/glass_shards_stress_pressure.mp3` | "Glass Shards - Light Pressure and Foley"，https://freesound.org/people/JelloApocalypse/sounds/802592/ | JelloApocalypse |
| `real/ext/mech_musicbox_clock_spring_windup.mp3` | "clock / music-box spring mechanism wind-up"，https://freesound.org/people/OrbitalChiller/sounds/171233/ | OrbitalChiller |
| `real/ext/mech_cassette_deck_buttons_snap.mp3` | "Cassette player buttons"，https://freesound.org/people/not_yr/sounds/680832/ | not_yr |
| `real/ext/mech_vcr_vhs_insert_eject_transport.mp3` | "VCR, VHS Tape Insert/Eject/Play/Reverse"，https://freesound.org/people/justamudkip/sounds/856137/ | justamudkip |
| `real/ext/prop_rotary_phone_pickup_slam.mp3` | "Rotary Phone Pick up and Slam down"，https://freesound.org/people/cookies+policy/sounds/556495/ | cookies+policy |
| `real/ext/prop_rotary_phone_dial_zero.mp3` | "Rotary Dial 0"，https://freesound.org/people/cookies%2Bpolicy/sounds/556475/ | cookies+policy |
| `real/ext/prop_rotary_phone_bell_ring_loop.mp3` | "Rotary Phone Ring loopable"，https://freesound.org/people/cookies+policy/sounds/556499/ | cookies+policy |
| `real/ext/prop_match_strike_ignite_crisp.mp3` | "Match strike 01"，https://freesound.org/people/scalywhale/sounds/423809/ | scalywhale |

## 本地一键拉取与响度统一命令

在仓库根目录运行 `python3 tools/sound/pull_and_master_momo_sfx.py`，脚本会按 `tools/sound/expanded_sfx_verified_81.json` 自动拉取 192 kbps 高质量试听母带，执行高通滤波、限幅和 BS.1770 响度校准（目标 `-16.0 LUFS`，真峰值不超过 `-1.5 dBTP`），输出至 `site/audio/sfx/real/ext/` 并生成 `manifest_ext.json`。如果只想拉取免署名的 CC0 素材，加 `--cc0-only` 参数即可。
