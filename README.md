# 郎世寧講座簡報

離線可投屏的 HTML 講座簡報，主題為郎世寧（Giuseppe Castiglione，1688–1766）。約三十分鐘。以瀏覽器打開 `index.html` 即可使用。

線上版本：https://wayneleong-byte.github.io/lang-shining-lecture/

倉庫：https://github.com/wayneleong-byte/lang-shining-lecture

## 如何使用

1. 下載或複製本資料夾，保持 `index.html` 與 `assets/` 在同一層。
2. 用瀏覽器打開 `index.html`（建議 Chrome、Edge、Safari 最新版）。
3. 按 **F** 進入全螢幕再投屏。
4. **空白鍵**、**→**、**Page Down** 或滑鼠點擊：下一步／下一頁。
5. **←**、**Page Up**：上一步／上一頁。
6. **?** 或 **H**：操作說明。
7. **N**：另開講者註記視窗（含約 30 分鐘計時）。講者註記**預設關閉**，不會在進入全螢幕時自動出現；請勿在投屏畫面打開本機註記面板。

兩則 YouTube 影片需連線播放，並已設定開始時間（38 秒、52 秒）。其餘畫作與展覽照片均已下載到 `assets/`，可離線展示。

時間線、來華路線圖請用空白鍵逐步揭示，不要一次跳過。

## 簡報結構（46 頁，約 30 分鐘）

| 段落 | 大約時長 | 內容 |
| --- | --- | --- |
| 開場與路徑 | 2 分鐘 | 封面、操作、講座四段路、他是誰 |
| 生平與澳門 | 8 分鐘 | 歐洲歲月、米蘭→熱那亞→葡萄牙→澳門→北京路線圖、澳門特寫、抵澳日期的不同記載、西畫東漸、動畫時間線、講者提供的卡通年表 |
| 畫風與花鳥 | 8 分鐘 | 海西體、《聚瑞圖》與瓷瓶、《花底仙尨》、《仙萼長春》、《書畫合璧竹骨摺扇》、《四季花卉棋盤》、《畫錦春圖》 |
| 走獸與紀實 | 6 分鐘 | 《百駿圖》、《如意驄》、《霜花鷂》、《茹黃豹》，以及孔雀、含羞草、狐猴、白鷹 |
| 影響 | 3 分鐘 | 清宮新體、《視學》、《鳥譜》與外銷畫的謹慎連結、西洋樓與得勝圖 |
| 當代轉譯 | 5 分鐘 | 2016《藝域漫遊》十一件指定展品，以及兩則官方 YouTube 影片 |
| 收束 | 1 分鐘 | 回到澳門與「如實觀看」 |

現場若播放影片較長，可只放一至兩分鐘，以維持總時長約 30 分鐘。

## 來源與使用限制

本簡報僅供**講座教育使用**。畫作、文物與展覽現場照片的版權屬於**台北故宮博物院**及其他原收藏、主辦單位，請勿另行商用或撤下出處再發布。每幅展出圖像均在畫面標示來源與原網址。

主要網頁來源：

- [神筆丹青——郎世寧來華三百年特展](https://theme.npm.edu.tw/exh104/giuseppecastiglione/ch/index.html)
- [抵華前後](https://theme.npm.edu.tw/exh104/giuseppecastiglione/ch/page-2.html)
- [院體新樣](https://theme.npm.edu.tw/exh104/giuseppecastiglione/ch/page-3.html)
- [圖成百駿](https://theme.npm.edu.tw/exh104/giuseppecastiglione/ch/page-4.html)
- [如真呈覽](https://theme.npm.edu.tw/exh104/giuseppecastiglione/ch/page-6.html)
- [巨幅名作：清 郎世寧 畫十駿犬霜花鷂](https://theme.npm.edu.tw/Oversized11203/page-1)（僅下載此件，未收錄同頁其他作品）
- [藝域漫遊——郎世寧新媒體藝術展](https://theme.npm.edu.tw/exh105/hongkong/ch/page-3_2.html)

YouTube（官方頻道嵌入，保留開始時間）：

- [「四季百駿—東西方交流的協奏曲」VR 360⁺（精華版・春夏）](https://www.youtube.com/watch?v=rl5HNA0A_6w&t=38s)（`start=38`）
- [古畫動漫：數位百駿圖](https://www.youtube.com/watch?v=6Jotl1zGT4o&t=52s)（`start=52`）

生平敘述另參考澳門《文化雜誌》、澳門記憶等公開研究，並改寫為講座用語，不整段照錄。抵澳日期文獻並不一致，簡報採用「1715 年夏天抵達澳門」的穩妥說法，同時註明特展頁寫 8 月 20 日。卡通年表為講者提供的視覺參考圖。

圖像清單見 `assets/SOURCES.json`。動畫使用本地存放的 GSAP 3 函式庫。

## 技術說明

- 單頁 HTML 簡報，翻頁與逐步揭示以 JavaScript 控制，入場與路線、時間線動畫使用 GSAP。
- 尊重 `prefers-reduced-motion`。
- 不含講者註記的預設投影模式，適合直接投屏。
