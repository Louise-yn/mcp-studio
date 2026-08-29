# 學測英文作文想法包（English Essay Ideas Platform）

一個純靜態的小型網頁應用，把 **111～115 學年度**大學入學考試中心（大考中心）
學科能力測驗英文作文題目，依「年份 → 題目」整理成可以直接拿來練習的
**想法包（idea packs）**：切入角度、論點、細節發想、好用字彙與句型。

## 這個平台在做什麼

- 依年份瀏覽 111～115 學年度的英文作文題目（情境、題目要求、寫作任務）。
- 每個題目下方提供 2～3 個不同的「切入角度」想法包，每個角度包含：
  - 核心論點
  - 想法／細節發想
  - 好用字彙
  - 好用句型
- 關鍵字搜尋（年份、題目、切入角度都可以搜到）。
- 一鍵複製單一想法包內容，方便貼到自己的筆記或練習稿。

## 內容來源與重要說明

題目情境、寫作任務等**官方資訊**整理自大考中心公告與公開新聞報導，每個題目
頁面下方都附上參考來源連結。

由於目前的執行環境**無法連線到 `ceec.edu.tw`、`unews.com.tw` 等網站**抓取
大考中心公布的佳作原文，因此各題的「想法包」（切入角度、論點、字彙句型）是
**根據官方公布的題目重新發想、原創撰寫的教學參考內容**，並不是佳作原文的
抄錄或翻譯。建議使用者仍應搭配大考中心官網公布的佳作原文一起參考、對照。

如果之後取得 PDF 或文字檔形式的佳作原文，可以直接編輯
`public/content/topics.json`，在對應題目的 `ideaGroups` 底下新增角度，或是新增
一個 `officialSamples`（佳作摘錄／連結）欄位——資料結構是單純的 JSON，
不需要改動任何程式碼即可擴充內容。

## 如何新增下一屆（例如 116 學年度）的題目

打開 `public/content/topics.json`，在 `topics`陣列最後新增一個物件，格式比照
既有的 111～115 題目（`id`、`year`、`examLabel`、`themeZh`/`themeEn`、
`prompt`、`ideaGroups`、`tips`、`sources`）即可，前端會自動抓取並顯示，
不需要修改 `app.js` 或 `index.html`。

## 執行方式

不需要 `npm install`（沒有任何外部相依套件）：

```bash
cd english-essay-ideas
npm start
# 或者直接：node server.js
```

打開 http://localhost:4300 即可瀏覽。

（`public/` 內也都是純靜態檔案，用任何靜態伺服器──例如
`npx serve public`──一樣可以開啟。）

## 目錄結構

```
english-essay-ideas/
├── server.js              # 零相依套件的靜態檔案伺服器
├── package.json
└── public/
    ├── index.html
    ├── style.css
    ├── app.js              # 讀取 content/topics.json 並渲染頁面
    └── content/
        └── topics.json     # 所有年份題目與想法包的內容資料
```

## License

MIT
