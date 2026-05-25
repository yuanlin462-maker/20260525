let weatherData;
let hoverScales = {}; // 新增：用於儲存每個城市的縮放動畫狀態
let cityListX = 25;   // 列表起始 X 座標
let cityListY = 80;   // 列表起始 Y 座標
let cityItemHeight = 26; // 每個站名的高度間距
const apiUrl = 'https://opendata.cwa.gov.tw/api/v1/rest/datastore/F-D0047-089?Authorization=rdec-key-123-45678-011121314';

// 台灣各縣市真實經緯度座標 [緯度 Lat, 經度 Lng]
const cityCoords = {
  "基隆市": [25.128, 121.741],
  "臺北市": [25.033, 121.565],
  "新北市": [25.012, 121.465],
  "桃園市": [24.993, 121.301],
  "新竹縣": [24.838, 121.011],
  "新竹市": [24.813, 120.967],
  "苗栗縣": [24.560, 120.821],
  "臺中市": [24.147, 120.673],
  "彰化縣": [24.051, 120.516],
  "南投縣": [23.915, 120.687],
  "雲林縣": [23.709, 120.431],
  "嘉義縣": [23.451, 120.255],
  "嘉義市": [23.481, 120.447],
  "臺南市": [22.999, 120.211],
  "高雄市": [22.627, 120.312],
  "屏東縣": [22.676, 120.488],
  "宜蘭縣": [24.757, 121.756],
  "花蓮縣": [23.977, 121.604],
  "臺東縣": [22.758, 121.144],
  "澎湖縣": [23.571, 119.579],
  "金門縣": [24.436, 118.315],
  "連江縣": [26.160, 119.929]
};

// Mappa 配置
let myMap;
const options = {
  lat: 25.128,
  lng: 121.741,
  zoom: 12,
  style: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
};

function setup() {
  const cnv = createCanvas(windowWidth, windowHeight);
  
  // 檢查 Mappa 是否已正確載入
  if (typeof Mappa === 'undefined') {
    console.error("找不到 Mappa 函式庫！請檢查 index.html 是否正確引入了 Mappa.js 且放在 sketch.js 之前。");
    return;
  }

  // 初始化地圖
  const mappa = new Mappa('Leaflet');
  myMap = mappa.tileMap(options);
  myMap.overlay(cnv);

  // 非同步取得 API 資料
  loadJSON(apiUrl, (data) => {
    weatherData = data;
    console.log(data);
  });
  textAlign(LEFT, TOP);
}

function draw() {
  clear(); // Mappa 需要用 clear() 而不是 background()，否則會蓋掉底圖
  noStroke();

  // 檢查資料是否已完全載入，且結構是否正確
  if (!weatherData || !weatherData.records || !weatherData.records.Locations) {
    textSize(24);
    text("正在載入全台天氣資料...", 30, 30);
    return;
  }

  // 根據 API 回傳格式，鍵名首字母通常為大寫
  let cityData = weatherData.records.Locations[0];
  let locations = cityData.Location; 

  if (!locations) {
    text("找不到地區資料，請檢查 API 回傳格式", 30, 30);
    return;
  }

  // 記錄目前滑鼠懸停的縣市資訊
  let hoveredCity = null;

  // 標題
  fill(50);
  textSize(24);
  textAlign(LEFT, TOP);
  text(`${cityData.DatasetDescription || '臺灣'} 降雨機率即時地圖`, 30, 30);

  // 繪製各城市氣泡
  for (let i = 0; i < locations.length; i++) {
    let locName = locations[i].LocationName;
    let rainElement = locations[i].WeatherElement.find(el => el.ElementName === "3小時降雨機率");
    let rainProb = rainElement ? parseInt(rainElement.Time[0].ElementValue[0].ProbabilityOfPrecipitation) : 0;
    
    // 取得天氣現象描述 (Wx)
    let weatherElement = locations[i].WeatherElement.find(el => el.ElementName === "天氣現象");
    let weatherDesc = weatherElement ? weatherElement.Time[0].ElementValue[0].Weather : "無資料";

    // 取得溫度
    let tempElement = locations[i].WeatherElement.find(el => el.ElementName === "溫度");
    let temperature = tempElement ? tempElement.Time[0].ElementValue[0].Temperature : "N/A";

    // 取得風速
    let windElement = locations[i].WeatherElement.find(el => el.ElementName === "風速");
    let windSpeed = windElement ? windElement.Time[0].ElementValue[0].WindSpeed : "N/A";

    // 取得該城市的座標映射
    let coords = cityCoords[locName];
    if (coords) {
      // 使用 Mappa 將經緯度轉換為當前畫布的像素座標
      const pos = myMap.latLngToPixel(coords[0], coords[1]);
      let x = pos.x;
      let y = pos.y;
      
      // 計算圖示大小 (以降雨機率決定圖示縮放)
      let iconSize = map(rainProb, 0, 100, 40, 100);

      // --- 動態縮放動畫邏輯 ---
      if (!hoverScales[locName]) hoverScales[locName] = 1.0; // 初始化縮放倍率
      let isHovered = dist(mouseX, mouseY, x, y) < iconSize / 2; // 判斷是否懸停
      let targetScale = isHovered ? 1.2 : 1.0; // 目標倍率：懸停時 1.2 倍，否則 1.0 倍
      hoverScales[locName] = lerp(hoverScales[locName], targetScale, 0.15); // 每幀平滑插值
      let displaySize = iconSize * hoverScales[locName]; // 最終繪製尺寸

      // 根據氣溫計算顏色：紅色代表高溫，藍色代表低溫
      let tempVal = parseFloat(temperature);
      let r = 200, g = 200, b = 200; // 預設灰色 (無資料時)
      if (!isNaN(tempVal)) {
        r = map(tempVal, 15, 35, 50, 255, true);   // 溫度越高，紅色分量越多
        g = map(tempVal, 15, 35, 150, 50, true);   // 調低綠色以增加冷暖對比
        b = map(tempVal, 15, 35, 255, 50, true);   // 溫度越低，藍色分量越多
      }
      
      // 繪製天氣圖示
      push();
      textSize(displaySize);
      textAlign(CENTER, CENTER);
      fill(r, g, b, 220); // 這裡的 fill 會稍微影響部分系統上 Emoji 的顏色深度
      let weatherIcon = getWeatherIcon(weatherDesc);
      text(weatherIcon, x, y);
      pop();
      
      // 如果目前是懸停狀態，更新資訊
      if (isHovered) {
        hoveredCity = {
          name: locName,
          prob: rainProb,
          desc: weatherDesc,
          temp: temperature,
          wind: windSpeed
        };
        // 懸停時讓圓圈發光更明顯
        stroke(255);
        strokeWeight(2);
        noFill();
        circle(x, y, displaySize + 10);
        noStroke();
      }

      // 標記文字
      fill(0); // 黑色文字
      stroke(255); // 文字外框增加可讀性
      strokeWeight(3); // 增加描邊粗細
      textAlign(CENTER, BOTTOM);
      textSize(14);
      text(locName, x, y - (displaySize / 2 + 5)); // 根據動態大小調整站名位置
      noStroke();
    }
  }

  // 繪製左側站名清單
  drawCityList();

  // 如果有懸停的縣市，繪製提示框 (Tooltip)
  if (hoveredCity) {
    drawTooltip(mouseX, mouseY, hoveredCity);
  }

  // 繪製溫度顏色圖例
  drawLegend();
}

// 繪製左側站名清單
function drawCityList() {
  push();
  let names = Object.keys(cityCoords);
  
  // 繪製列表背景半透明底色
  fill(255, 255, 255, 180);
  rect(10, cityListY - 10, 100, names.length * cityItemHeight + 20, 8);

  textSize(16);
  textAlign(LEFT, CENTER);

  for (let i = 0; i < names.length; i++) {
    let name = names[i];
    let y = cityListY + i * cityItemHeight;

    // 檢查滑鼠是否懸停在文字上
    let isHover = mouseX > 15 && mouseX < 105 && mouseY > y - 10 && mouseY < y + 10;
    
    if (isHover) {
      fill(255, 0, 0); // 懸停時變紅色
      cursor(HAND);
    } else {
      fill(50);
    }
    text(name, cityListX, y);
  }
  pop();
}

// 處理滑鼠點擊站名跳轉
function mousePressed() {
  let names = Object.keys(cityCoords);
  for (let i = 0; i < names.length; i++) {
    let name = names[i];
    let y = cityListY + i * cityItemHeight;

    // 如果點擊範圍在站名區域內
    if (mouseX > 15 && mouseX < 105 && mouseY > y - 10 && mouseY < y + 10) {
      let coords = cityCoords[name];
      // 使用 Leaflet 的 flyTo 進行平滑移動，參數為 [lat, lng] 和 縮放層級
      myMap.map.flyTo(coords, 12);
      return false; // 阻止瀏覽器預設行為
    }
  }
}

// 繪製顏色圖例
function drawLegend() {
  push();
  // 定義色條尺寸
  let barW = 15;
  let barH = 200;
  // 將位置設定在畫面右側，並垂直置中
  let x = width - 60;
  let y = (height - barH) / 2;

  // 繪製圖例背景底色（半透明白色）
  fill(255, 255, 255, 200);
  noStroke();
  // 調整背景框尺寸以符合垂直版面
  rect(x - 45, y - 40, barW + 55, barH + 65, 8);

  // 繪製標題
  fill(50);
  textSize(12);
  textAlign(CENTER, BOTTOM);
  text("溫度\n(°C)", x + barW / 2, y - 8);

  // 透過迴圈繪製垂直漸層顏色條 (由上而下：紅 35°C -> 藍 15°C)
  for (let i = 0; i < barH; i++) {
    let interVal = map(i, 0, barH, 35, 15); // 頂端為高溫，底部為低溫
    let r = map(interVal, 15, 35, 50, 255);
    let g = map(interVal, 15, 35, 150, 50);
    let b = map(interVal, 15, 35, 255, 50);
    stroke(r, g, b);
    line(x, y + i, x + barW, y + i);
  }

  // 標註溫度數值
  noStroke();
  fill(50);
  textSize(11);
  textAlign(RIGHT, CENTER);
  text("35°C", x - 5, y);             // 頂端數值
  text("15°C", x - 5, y + barH);      // 底部數值
  pop();
}

// 繪製懸停提示框
function drawTooltip(x, y, city) {
  push();
  let margin = 15;
  let padding = 12;
  let txt = `${city.name}\n預報: ${city.desc}\n溫度: ${city.temp}°C\n風速: ${city.wind} m/s\n降雨機率: ${city.prob}%`;
  
  textSize(16);
  textLeading(22); // 設定行高

  // 計算多行文字中最大寬度
  let lines = txt.split('\n');
  let maxW = 0;
  for (let line of lines) {
    maxW = Math.max(maxW, textWidth(line));
  }
  let boxW = maxW + 2 * padding;
  let boxH = lines.length * 22 + padding * 2; 

  // 繪製半透明深色背景
  fill(0, 0, 0, 220);
  stroke(255, 100);
  rect(x + margin, y + margin, boxW, boxH, 8);

  // 繪製文字
  noStroke();
  fill(255);
  textAlign(LEFT, TOP);
  text(txt, x + margin + padding, y + margin + padding);
  pop();
}

// 天氣現象描述轉換為圖示
function getWeatherIcon(desc) {
  if (desc.includes('雷') && desc.includes('雨')) return '⛈';
  if (desc.includes('雷')) return '🌩';
  if (desc.includes('雨') && (desc.includes('晴') || desc.includes('🌤'))) return '🌦';
  if (desc.includes('雨')) return '🌧';
  if (desc.includes('雪')) return '🌨';
  if (desc.includes('晴') && desc.includes('多雲')) return '🌤';
  if (desc.includes('多雲') && desc.includes('晴')) return '⛅';
  if (desc.includes('晴')) return '☀';
  if (desc.includes('多雲時陰') || desc.includes('陰時多雲')) return '🌥';
  if (desc.includes('多雲') || desc.includes('陰')) return '☁';
  return '☁';
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
}
