const express = require('express');
const { TelegramClient } = require('telegram');
const { StringSession } = require('telegram/sessions');
const fs = require('fs');

const app = express();
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

const CONFIG_FILE = 'config.json';

// DEFAULT CONFIG
let config = {
    tokens: [],
    chat_id: '',
    messages: [],
    speed: 1,
    prefix: '',
    typing_enabled: true
};

// DOSYAYI OKU
if (fs.existsSync(CONFIG_FILE)) {
    try {
        const data = fs.readFileSync(CONFIG_FILE, 'utf8');
        config = JSON.parse(data);
        console.log('✅ Config yüklendi');
    } catch (e) {
        console.log('⚠️ Config okuma hatası, yenisi oluşturuluyor');
        fs.writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2));
    }
} else {
    fs.writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2));
    console.log('✅ Yeni config oluşturuldu');
}

function saveConfig() {
    try {
        fs.writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2));
        console.log('💾 Config kaydedildi');
        return true;
    } catch (e) {
        console.log('❌ Config kaydetme hatası:', e);
        return false;
    }
}

let running = false;
let sendInterval = null;

const HTML = `
<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Bot Sender PRO</title>
    <style>
        * { margin:0; padding:0; box-sizing:border-box; }
        body { background:#0a0a0a; color:#ccc; font-family:Arial; padding:15px; }
        .container { max-width:800px; margin:auto; background:#141414; padding:20px; border:1px solid #2a2a2a; border-radius:6px; }
        h1 { color:#fff; font-size:20px; text-align:center; margin-bottom:12px; }
        .status { background:#1a1a1a; padding:10px; border-radius:4px; margin:10px 0; display:flex; justify-content:space-between; flex-wrap:wrap; }
        .dot { display:inline-block; width:10px; height:10px; border-radius:50%; margin-right:6px; }
        .green { background:#00cc66; box-shadow:0 0 20px #00cc6644; }
        .red { background:#cc2244; }
        .section { border:1px solid #222; padding:12px; margin:8px 0; border-radius:4px; background:#111; }
        .section h3 { color:#66aaff; font-size:13px; margin-bottom:6px; }
        input, textarea { width:100%; padding:8px; background:#0d0d0d; border:1px solid #333; color:#fff; font-size:13px; border-radius:3px; margin-bottom:4px; }
        input:focus, textarea:focus { border-color:#4488ff; outline:none; }
        .btn { padding:7px 16px; border:none; border-radius:3px; font-size:12px; cursor:pointer; font-weight:bold; transition:0.2s; }
        .btn:hover { opacity:0.8; }
        .btn-blue { background:#0066cc; color:#fff; }
        .btn-green { background:#00995d; color:#fff; }
        .btn-red { background:#cc2244; color:#fff; }
        .btn-yellow { background:#cc8800; color:#fff; }
        .flex { display:flex; gap:5px; flex-wrap:wrap; }
        .flex input { flex:1; margin-bottom:0; }
        .tag { background:#1a1a2a; padding:3px 10px; border-radius:12px; font-size:12px; display:inline-block; margin:2px; }
        .tag .x { color:#ff4466; cursor:pointer; margin-left:4px; font-weight:bold; }
        .log { background:#080808; padding:8px; border-radius:3px; max-height:120px; overflow-y:auto; font-size:11px; border:1px solid #1a1a1a; }
        .log p { margin:2px 0; color:#8899aa; }
        .log .ok { color:#66ddaa; }
        .log .err { color:#ff4466; }
        .log .info { color:#66aaff; }
        .big { font-size:18px; font-weight:bold; }
        .saved { color:#66ddaa; font-size:11px; margin-left:10px; }
        .msg-item { background:#0d0d1a; padding:6px 10px; margin:4px 0; border-radius:3px; display:flex; justify-content:space-between; align-items:center; border-left:3px solid #4488ff; }
        .msg-item .del { color:#ff4466; cursor:pointer; font-weight:bold; margin-left:10px; }
        .msg-item .num { color:#4488ff; font-weight:bold; margin-right:8px; }
        .switch { position:relative; width:40px; height:22px; display:inline-block; }
        .switch input { opacity:0; width:0; height:0; }
        .slider { position:absolute; cursor:pointer; top:0; left:0; right:0; bottom:0; background:#333; transition:.3s; border-radius:22px; }
        .slider:before { position:absolute; content:""; height:16px; width:16px; left:3px; bottom:3px; background:#888; transition:.3s; border-radius:50%; }
        .switch input:checked + .slider { background:#00995d; }
        .switch input:checked + .slider:before { transform:translateX(18px); background:#fff; }
        .checkbox-label { display:flex; align-items:center; gap:8px; cursor:pointer; font-size:13px; }
    </style>
</head>
<body>
<div class="container">
    <h1>Bot Sender PRO <span id="saveStatus" class="saved">✅ Hazır</span></h1>
    
    <div class="status">
        <div><span class="dot red" id="dot"></span><span id="statusText" class="big">DURAKLATILDI</span></div>
        <div><span id="tokenCount">0</span> bot | <span id="msgCount">0</span> mesaj</div>
    </div>

    <div class="section">
        <h3>Bot Token</h3>
        <div class="flex">
            <input type="text" id="tokenInput" placeholder="1234567890:ABCdef...">
            <button class="btn btn-blue" onclick="addToken()">Ekle</button>
        </div>
        <div id="tokenList"></div>
        <div class="flex" style="margin-top:6px;">
            <button class="btn btn-yellow" onclick="addManyTokens(100)">+100</button>
            <button class="btn btn-yellow" onclick="addManyTokens(1000)">+1000</button>
        </div>
    </div>

    <div class="section">
        <h3>Hedef Chat ID</h3>
        <div class="flex">
            <input type="text" id="chatInput" placeholder="-1001234567890">
            <button class="btn btn-blue" onclick="saveChatId()">Kaydet</button>
        </div>
    </div>

    <div class="section">
        <h3>Mesajlar (<span id="msgCountLabel">0</span>)</h3>
        <div class="flex">
            <input type="text" id="msgInput" placeholder="Yeni mesaj yaz" style="flex:3;">
            <button class="btn btn-blue" onclick="addMessage()">Ekle</button>
        </div>
        <div style="margin-top:6px;">
            <div class="flex">
                <input type="text" id="prefixInput" placeholder="Prefix (opsiyonel)">
                <button class="btn btn-yellow" onclick="savePrefix()">Kaydet</button>
            </div>
        </div>
        <div id="msgList" style="margin-top:6px;"></div>
    </div>

    <div class="section">
        <h3>Ayarlar</h3>
        <div class="flex" style="justify-content:space-between;align-items:center;flex-wrap:wrap;">
            <div class="flex">
                <label>Hiz:</label>
                <input type="number" id="speedInput" value="1" step="0.1" min="0.1" style="width:70px;">
                <button class="btn btn-yellow" onclick="saveSpeed()">Kaydet</button>
            </div>
            <div class="flex">
                <label class="checkbox-label">
                    <span class="switch">
                        <input type="checkbox" id="typingToggle">
                        <span class="slider"></span>
                    </span>
                    Typing
                </label>
                <button class="btn btn-yellow" onclick="saveTyping()">Kaydet</button>
            </div>
        </div>
    </div>

    <div class="section">
        <div class="flex">
            <button class="btn btn-green" onclick="startBot()" style="font-size:16px;padding:12px 30px;">BASLAT - SONSUZ</button>
            <button class="btn btn-red" onclick="stopBot()" style="font-size:16px;padding:12px 30px;">DURDUR</button>
            <button class="btn btn-yellow" onclick="loadData()">YENILE</button>
        </div>
    </div>

    <div class="section">
        <h3>Canli Log</h3>
        <div class="log" id="log"><p class="ok">Sistem hazir</p></div>
    </div>
</div>

<script>
function addLog(msg,t){
    const l=document.getElementById('log');
    const p=document.createElement('p');
    p.className=t||'info';
    p.textContent='['+new Date().toLocaleTimeString()+'] '+msg;
    l.appendChild(p);
    l.scrollTop=l.scrollHeight;
    if(l.children.length>50)l.removeChild(l.firstChild);
}

function updateStatus(r,c,m){
    document.getElementById('dot').className='dot '+(r?'green':'red');
    document.getElementById('statusText').textContent=r?'CALISIYOR - SONSUZ':'DURAKLATILDI';
    document.getElementById('tokenCount').textContent=c||0;
    document.getElementById('msgCount').textContent=m||0;
    document.getElementById('msgCountLabel').textContent=m||0;
}

function loadData(){
    fetch('/get_data')
    .then(r=>r.json())
    .then(data=>{
        // Tokens
        const d=document.getElementById('tokenList');
        d.innerHTML='';
        if(data.tokens && data.tokens.length){
            data.tokens.forEach(t=>{
                const s=document.createElement('span');
                s.className='tag';
                s.innerHTML=t.substring(0,10)+'... <span class="x" onclick="removeToken(\\''+t+'\\')">x</span>';
                d.appendChild(s);
            });
        }
        
        document.getElementById('chatInput').value=data.chat_id||'';
        document.getElementById('prefixInput').value=data.prefix||'';
        document.getElementById('speedInput').value=data.speed||1;
        document.getElementById('typingToggle').checked=data.typing_enabled!==false;
        
        const ml=document.getElementById('msgList');
        ml.innerHTML='';
        if(data.messages && data.messages.length){
            data.messages.forEach((msg,i)=>{
                if(msg && msg.trim()){
                    const div=document.createElement('div');
                    div.className='msg-item';
                    div.innerHTML='<span><span class="num">#'+(i+1)+'</span>'+msg+'</span><span class="del" onclick="removeMsg('+i+')">x</span>';
                    ml.appendChild(div);
                }
            });
        }
        
        updateStatus(data.running,data.tokens?data.tokens.length:0,data.messages?data.messages.filter(m=>m&&m.trim()).length:0);
        document.getElementById('saveStatus').textContent='✅ Guncel';
        document.getElementById('saveStatus').style.color='#66ddaa';
    })
    .catch(e=>{
        console.log('Yükleme hatası:', e);
        document.getElementById('saveStatus').textContent='⚠️ Baglanti hatasi';
        document.getElementById('saveStatus').style.color='#ffaa44';
    });
}

function saveChatId(){
    const chatId = document.getElementById('chatInput').value.trim();
    if(!chatId){ addLog('Chat ID bos!','err'); return; }
    
    fetch('/save_chat_id',{
        method:'POST',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify({chat_id:chatId})
    })
    .then(r=>r.json())
    .then(d=>{
        if(d.status=='ok'){
            addLog('Chat ID kaydedildi: '+chatId,'ok');
            loadData();
        }
    });
}

function savePrefix(){
    const prefix = document.getElementById('prefixInput').value.trim();
    fetch('/save_prefix',{
        method:'POST',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify({prefix:prefix})
    })
    .then(r=>r.json())
    .then(d=>{
        if(d.status=='ok'){ addLog('Prefix kaydedildi','ok'); loadData(); }
    });
}

function saveSpeed(){
    const speed = parseFloat(document.getElementById('speedInput').value)||1;
    fetch('/save_speed',{
        method:'POST',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify({speed:speed})
    })
    .then(r=>r.json())
    .then(d=>{
        if(d.status=='ok'){ addLog('Hiz kaydedildi: '+speed+' sn','ok'); loadData(); }
    });
}

function saveTyping(){
    const enabled = document.getElementById('typingToggle').checked;
    fetch('/save_typing',{
        method:'POST',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify({typing_enabled:enabled})
    })
    .then(r=>r.json())
    .then(d=>{
        if(d.status=='ok'){ addLog('Typing: '+(enabled?'Acik':'Kapali'),'ok'); loadData(); }
    });
}

function addMessage(){
    const msg = document.getElementById('msgInput').value.trim();
    if(!msg){ addLog('Mesaj yaz!','err'); return; }
    
    fetch('/add_message',{
        method:'POST',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify({message:msg})
    })
    .then(r=>r.json())
    .then(d=>{
        if(d.status=='ok'){
            addLog('Mesaj eklendi: '+msg,'ok');
            document.getElementById('msgInput').value='';
            loadData();
        }
    });
}

function removeMsg(index){
    if(!confirm('Mesaj silinsin mi?'))return;
    fetch('/remove_message',{
        method:'POST',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify({index:index})
    })
    .then(r=>r.json())
    .then(d=>{
        if(d.status=='ok'){ addLog('Mesaj silindi','ok'); loadData(); }
    });
}

function addToken(){
    const t=document.getElementById('tokenInput').value;
    if(!t){ addLog('Token yaz!','err'); return; }
    fetch('/add_token',{
        method:'POST',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify({token:t})
    })
    .then(r=>r.json())
    .then(d=>{
        if(d.status=='ok'){
            addLog('Token eklendi','ok');
            document.getElementById('tokenInput').value='';
            loadData();
        }
    });
}

function addManyTokens(count){
    fetch('/add_many_tokens',{
        method:'POST',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify({count:count})
    })
    .then(r=>r.json())
    .then(d=>{
        if(d.status=='ok'){ addLog(d.count+' token eklendi','ok'); loadData(); }
    });
}

function removeToken(t){
    if(!confirm('Sil?'))return;
    fetch('/remove_token',{
        method:'POST',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify({token:t})
    })
    .then(r=>r.json())
    .then(d=>{
        if(d.status=='ok'){ addLog('Token silindi','ok'); loadData(); }
    });
}

function startBot(){
    fetch('/start',{method:'POST'})
    .then(r=>r.json())
    .then(d=>{
        if(d.status=='started'){ addLog('>>> BOT BASLATILDI - SONSUZ <<<','ok'); loadData(); }
        else{ addLog('Hata: '+d.msg,'err'); }
    });
}

function stopBot(){
    fetch('/stop',{method:'POST'})
    .then(r=>r.json())
    .then(d=>{
        if(d.status=='stopped'){ addLog('>>> BOT DURDURULDU <<<','err'); loadData(); }
    });
}

loadData();
setInterval(loadData, 5000);
</script>
</body>
</html>
`;

// ============ ROUTES ============
app.get('/', (req, res) => res.send(HTML));

app.get('/get_data', (req, res) => {
    res.json({ 
        tokens: config.tokens || [],
        running: running,
        chat_id: config.chat_id || '',
        messages: config.messages || [],
        speed: config.speed || 1,
        prefix: config.prefix || '',
        typing_enabled: config.typing_enabled !== false
    });
});

app.post('/save_chat_id', (req, res) => {
    config.chat_id = req.body.chat_id || '';
    saveConfig();
    res.json({ status: 'ok' });
});

app.post('/save_prefix', (req, res) => {
    config.prefix = req.body.prefix || '';
    saveConfig();
    res.json({ status: 'ok' });
});

app.post('/save_speed', (req, res) => {
    config.speed = parseFloat(req.body.speed) || 1;
    saveConfig();
    res.json({ status: 'ok' });
});

app.post('/save_typing', (req, res) => {
    config.typing_enabled = req.body.typing_enabled !== false;
    saveConfig();
    res.json({ status: 'ok' });
});

app.post('/add_token', (req, res) => {
    const token = req.body.token;
    if (token && !config.tokens.includes(token)) {
        config.tokens.push(token);
        saveConfig();
        res.json({ status: 'ok' });
    } else {
        res.json({ status: 'error', msg: 'Token zaten var' });
    }
});

app.post('/add_many_tokens', (req, res) => {
    const count = parseInt(req.body.count) || 100;
    for (let i = 0; i < count; i++) {
        config.tokens.push('bot_' + Date.now() + '_' + i);
    }
    saveConfig();
    res.json({ status: 'ok', count: count });
});

app.post('/remove_token', (req, res) => {
    const token = req.body.token;
    config.tokens = config.tokens.filter(t => t !== token);
    saveConfig();
    res.json({ status: 'ok' });
});

app.post('/add_message', (req, res) => {
    const msg = req.body.message;
    if (msg && msg.trim()) {
        if (config.messages.length === 1 && config.messages[0] === '') {
            config.messages = [];
        }
        config.messages.push(msg.trim());
        saveConfig();
        res.json({ status: 'ok' });
    } else {
        res.json({ status: 'error', msg: 'Mesaj boş' });
    }
});

app.post('/remove_message', (req, res) => {
    const index = parseInt(req.body.index);
    if (config.messages && config.messages.length > index) {
        config.messages.splice(index, 1);
        if (config.messages.length === 0) {
            config.messages = [''];
        }
        saveConfig();
        res.json({ status: 'ok' });
    } else {
        res.json({ status: 'error' });
    }
});

app.post('/start', (req, res) => {
    if (running) return res.json({ status: 'error', msg: 'Zaten calisiyor' });
    if (!config.tokens || !config.tokens.length) return res.json({ status: 'error', msg: 'Token ekle' });
    if (!config.chat_id) return res.json({ status: 'error', msg: 'Chat ID gir' });
    
    const msgs = (config.messages || ['']).filter(m => m && m.trim());
    if (!msgs.length) return res.json({ status: 'error', msg: 'Mesaj ekle' });
    
    running = true;
    startSending();
    res.json({ status: 'started' });
});

app.post('/stop', (req, res) => {
    running = false;
    if (sendInterval) {
        clearInterval(sendInterval);
        sendInterval = null;
    }
    res.json({ status: 'stopped' });
});

app.get('/ping', (req, res) => {
    res.json({ status: 'alive', time: new Date().toISOString(), running: running });
});

// ============ KEEP ALIVE - ASLA UYUMA ============
function startKeepAlive() {
    const port = process.env.PORT || 5000;
    const host = process.env.RENDER_EXTERNAL_HOSTNAME || `localhost:${port}`;
    const url = `https://${host}/ping`;
    
    console.log('🔄 Keep-alive baslatildi - Her 20 saniyede bir ping');
    
    // İlk ping hemen
    setTimeout(() => {
        fetch(url).catch(() => {});
    }, 1000);
    
    // Sürekli ping
    setInterval(() => {
        fetch(url)
            .then(r => r.json())
            .then(data => {
                console.log(`🏓 ${new Date().toLocaleTimeString()} PING OK - Running: ${data.running}`);
            })
            .catch(e => {
                // Localhost dene
                fetch(`http://localhost:${port}/ping`).catch(() => {});
            });
    }, 20000); // Her 20 saniye
}

// ============ BOT GONDERME ============
async function startSending() {
    const apiId = 2040;
    const apiHash = 'b18441a1ff607e10a989891a5462e627';
    const chatId = config.chat_id;
    const speedMs = config.speed * 1000;
    const prefix = config.prefix || '';
    const typingEnabled = config.typing_enabled !== false;
    
    let messages = (config.messages || ['']).filter(m => m && m.trim());
    if (!messages.length) messages = ['Mesaj'];
    
    let clients = [];
    let clientIndex = 0;
    let msgIndex = 0;
    
    for (const token of config.tokens) {
        try {
            const session = new StringSession('');
            const client = new TelegramClient(session, apiId, apiHash, {
                connectionRetries: 3,
            });
            await client.start({ botAuthToken: token });
            clients.push(client);
            console.log(`✅ Bot ${token.substring(0,10)} baglandi`);
        } catch (e) {
            console.log(`❌ Bot hata: ${e.message}`);
        }
    }
    
    if (!clients.length) {
        console.log('❌ Hic bot baglanamadi');
        running = false;
        return;
    }
    
    console.log(`🚀 ${clients.length} bot calisiyor`);
    console.log(`📝 ${messages.length} mesaj`);
    console.log(`🎯 Chat ID: ${chatId}`);
    console.log(`⏱️ Hiz: ${config.speed} saniye`);
    
    sendInterval = setInterval(async () => {
        if (!running) {
            clearInterval(sendInterval);
            return;
        }
        
        const client = clients[clientIndex % clients.length];
        clientIndex++;
        
        const msg = messages[msgIndex % messages.length];
        msgIndex++;
        
        const fullMsg = prefix ? prefix + ' ' + msg : msg;
        
        try {
            if (typingEnabled) {
                await client.sendAction(chatId, 'typing');
                await new Promise(resolve => setTimeout(resolve, 2000 + Math.random() * 3000));
            }
            await client.sendMessage(chatId, { message: fullMsg });
            console.log(`📤 ${new Date().toLocaleTimeString()} -> ${fullMsg.substring(0,30)}...`);
        } catch (e) {
            console.log(`⚠️ Hata: ${e.message}`);
        }
    }, speedMs);
}

// ============ SERVER ============
const port = process.env.PORT || 5000;
app.listen(port, '0.0.0.0', () => {
    console.log(`✅ Server ${port} portunda calisiyor`);
    console.log(`🔗 https://${process.env.RENDER_EXTERNAL_HOSTNAME || 'localhost'}`);
    console.log('🔄 Keep-alive ile asla uyumaz!');
    
    // Keep-alive başlat
    setTimeout(startKeepAlive, 2000);
});