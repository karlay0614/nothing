https://docs.google.com/spreadsheets/d/1--o50Qyr39mJRe1jHkhk8cy81r2mkG6WX__y1uo5AFU/edit?gid=540994226#gid=540994226

var FOLDER_ID = '1eaCoIVhCze4RNVWPlzOLMkaR4TyEGJ1_';
var IMGBB_API_KEY = '6ea908df254aa77c7e7be55101ab5c4e';
var FACE_SHEET_ID = '1--o50Qyr39mJRe1jHkhk8cy81r2mkG6WX__y1uo5AFU'; // 存放人臉資料的試算表
var FACE_SHEET_NAME = '人臉資料';




==第2組  吳釗穎

您的用戶 ID
U2a6f9d8412f4b27fc505626bed76c820


zfkJoOfGoVUDfJcCGs7jZv5PcRTPOma3c4KXLwPtTtULjROM9Rs2zXGDCELgx+yU9+Hgd2bTmnGHTbqVr7J7yh uZK/o72HdRRiqXtwy3J35Vl4zsYcC8tOg3EE8GW8+DPtRkWC/quNk9OXrbxej7wwdB04t89/1O/w1cDnyilFU=


跌倒偵測功能，還要增加 火災偵測 , 例如失火 , 瓦斯爐起火,電線走火

我來加入火災偵測:用影像的火焰顏色與閃爍來判斷,可以框出「瓦斯爐」和「電線/插座」重點區域,分別標成瓦斯爐起火、電線走火,其餘畫面視為一般失火。警報同樣會推播 LINE 並寫入 Sheet。先改網頁。


整份貼上 Code.gs,把 IMGBB_API_KEY 換成你自己的,存檔。
編輯器選 testFire 按「執行」,LINE 會收到一則火災警報的文字樣式。
「部署 → 管理部署作業 → 編輯 → 新版本」重新發布,網址不變。
換上新的 index.html。

網頁上怎麼用

全畫面監控:啟動攝影機後自動開始,偵測到會標示「失火」。
瓦斯爐 / 電線:按「➕ 瓦斯爐區域」或「➕ 電線/插座區域」,在畫面上拖曳框出位置,之後在該區域偵測到的會判為「瓦斯爐起火」或「電線走火」。電線區域還會偵測亮點突然暴增的火花,3 秒內出現 3 次就觸發。
測試:按「🧪 測試火災警報畫面」,不用真的點火。
警報關閉後:30 秒內不會再次觸發,避免火源還在畫面中時一直響。

測試與限制

不要用真火測試。可以用手機或螢幕播放火焰影片對著鏡頭,或直接用測試按鈕。
這是用顏色加閃爍判斷的輔助功能。紅色霓虹燈、暖色閃爍燈、螢幕上的火焰畫面都可能誤判。陽光直射、攝影機過曝時也可能漏判。
沒有做煙霧偵測。電線走火初期常常先冒煙、沒有明火,這種情況網頁抓不到。
它不能取代住宅用火災警報器與瓦斯漏氣偵測器。有人在家時,這些設備比攝影機可靠得多。
誤報太多就把靈敏度往左調,抓不到就往右調,預設 3。

你實際在廚房或實驗場地測試後,把誤判或漏判的情況告訴我,我可以再調整判斷參數。


index.html 已加入「📊 開啟 Google 試算表」按鈕,位置在攝影機畫面下方,跟「▶️ 啟動攝影機」「🧪 測試警報畫面」同一排。點下去會在新分頁開啟你給的那份試算表連結。

按鈕只是普通連結,不需要改 Code.gs,也不用重新部署,換上新的 index.html 就能用。

另外要提醒一下,這份試算表裡有人臉特徵資料。如果把網頁放到別人也能開的地方,對方按了這個按鈕,也只有被你分享過權限的 Google 帳號才看得到內容。分享設定請維持在「限制存取」,只給需要的人。

「📊 開啟 Google 試算表」按鈕已移到右側欄的「事件紀錄」上方,原本在攝影機畫面下方那排的按鈕已經拿掉,現在只有一個。按鈕改成跟側欄同寬、文字置中。這次只改了版面,不用動 Code.gs,換上新的 index.html 就好。


跌倒偵測、 火災偵測 , 例如失火 , 瓦斯爐起火,電線走火 , 還要增加  老人心悸 ,表情痛苦 ,手按心臟
改採google gemni API key 視覺影像 辨識技術

我先確認 Gemini API 目前可用的模型、圖片輸入格式、免費額度限制,再動手。

index.html 已經接上 Gemini 視覺分析,並新增「身體不適」警報(手按胸口、表情痛苦)。語法、元件 id 和「手按胸口」的判斷邏輯我用模擬資料測過,但沒辦法真的呼叫 Gemini 或開攝影機,請你實測。

運作方式
Gemini 判斷四件事:跌倒、火災(會分失火、瓦斯爐起火、電線走火)、身體不適(手按胸口加表情痛苦)、並附一句畫面說明。
金鑰不放在網頁:網頁把畫面傳給 Apps Script,由它用 Gemini_API_Key 呼叫 Gemini。你截圖裡的指令碼屬性已經有這個名稱,不用改。
本機偵測先初篩,再讓 Gemini 複核:骨架判斷出跌倒、顏色加閃爍判斷出火焰,都會先問 Gemini。Gemini 確認才響警報,否定就忽略並記錄。Gemini 連線失敗時,跌倒和火災仍用本機判斷直接警報,不會漏報。
身體不適需要 Gemini 才會判斷:手持續按在胸口 2.5 秒會觸發初篩,但只靠姿勢太容易誤報(交叉手臂、抓癢),所以一定要 Gemini 確認。
定時巡檢:預設每 60 秒送一張畫面,也能選 30 秒到 5 分鐘,或完全不巡檢。巡檢能抓到本機看不出的情況,例如只有煙、或表情痛苦。
警報:LINE 訊息、Sheet 紀錄、警報畫面都會附上 Gemini 的判斷說明。
完整 Code.gs

FOLDER_ID、IMGBB_API_KEY、token、targetId、Gemini_API_Key 現在都從「指令碼屬性」讀取。要換模型的話,可以另外加一個 GEMINI_MODEL 屬性。
1.居家跌倒偵測系統 ,改成 AI安全防護監測系統
2.老人心悸 ,表情痛苦 ,手按心臟,身體不適(手按胸口加表情痛苦) ,請用


老人心悸 ,表情痛苦 ,手按心臟,身體不適(手按胸口加表情痛苦) ,請用Gemini 視覺分析 , 已經購買點數

-
  - 讀取 Apps Script 指令碼屬性 Gemini_API_Key
  - 接收網頁傳來的 JPEG 畫面
  - 呼叫 Gemini gemini-3.5-flash-lite
  - 判斷跌倒、火災、瓦斯爐起火、電線走火
  - 判斷老人手按胸口／心臟區域且表情痛苦的身體不適
  - 回傳結構化 JSON 給網頁
  - 可將事件與照片寫入 Google 試算表和雲端硬碟
- 更新 [readme.txt](C:\\ccy\\跌倒偵測1151204\\readme.txt)，加入部署設定說明。
使用方式：
1. 將 Code.gs 貼入 Apps Script 專案。
2. 在「專案設定 → 指令碼屬性」新增：
   Gemini_API_Key
3. 將 Apps Script 部署為網路應用程式。
4. 把 /exec 網址貼到網頁的 Apps Script 網址欄位。
5. 啟動攝影機並開啟「啟用 Gemini 視覺判斷」。
已完成 JavaScript 語法檢查，但尚未使用你的 Apps Script 金鑰實際呼叫 Gemini。

若畫面顯示「Your API key was reported as leaked」,請立刻到 Google AI Studio 撤銷或刪除舊金鑰,建立新的 Gemini API 金鑰,再回到 Apps Script 的指令碼屬性更新 `Gemini_API_Key`。不要把金鑰貼在網頁、GitHub、截圖或聊天訊息中。

啟用 Gemini 且攝影機啟動後,網頁會自動先分析一次,之後依「定時巡檢」間隔持續分析,不需要按「立即分析一次」。要讓警報同時推播 LINE,請在 Apps Script 指令碼屬性設定 `token`、`targetId` 和 `IMGBB_API_KEY`。跌倒、火災與身體不適事件會推送文字,若有照片也會一併推送圖片。


只選擇第二組，也會傳送到第一組, 請查程式碼, 產生完整code.gz 或index.html

Opening the uploaded Index.html file now.

我先看你上傳的 Index.html,找出選單的值是怎麼送到後端的。

我已經改好完整的 Code.gs,語法檢查通過。Index.html 不用改。

修正內容

後端現在會讀取前端送來的 lineTarget:group1 只送第1組,group2 只送第2組,all 兩組都送,none 完全不送。
前端填的 token 和 targetId 優先使用,留空才用指令碼屬性。
選 none 時連圖片都不會上傳到 ImgBB。
如果選的那一組沒設定 token 或 targetId,會寫進「LINE紀錄」說明原因,不會偷偷改送另一組。
我順手刪掉了檔案最上方硬編碼的 IMGBB_API_KEY、FOLDER_ID 等 var 行,因為程式本來就是從指令碼屬性讀取。

部署步驟

用新的 Code.gs 整個取代 Apps Script 的程式碼。
部署 → 管理部署作業 → 編輯 → 版本選「新版本」→ 部署。沒做這步,Web App 仍會跑舊程式。
重新整理網頁,選「第2組」後按一次「儲存」,再測試。

測試後看「LINE紀錄」工作表,事件類型欄會顯示 fall_detected_… / group2,只出現 group2 就代表只送了第2組。

其他建議

ImgBB 金鑰已經貼在對話裡,建議到 ImgBB 重新產生,再更新指令碼屬性 IMGBB_API_KEY。
你的指令碼屬性截圖裡 Gemini_API_Key 看起來是以 AQ.A 開頭,一般 Gemini 金鑰是 AIza 開頭。如果 Gemini 分析仍然回 403 或 400,請確認金鑰是在 Google AI Studio 新建的。
