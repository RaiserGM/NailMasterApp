'use strict';
const db = require('./db');
function getSetting(key,def=''){try{const r=db.prepare('SELECT value FROM settings WHERE key=?').get(key);return r?r.value:def;}catch{return def;}}

async function sendNotification(methods,contacts,message,subject='Уведомление — Manicure Studio'){
  const results={};
  for(const m of methods){
    try{
      if(m==='email'&&contacts.email){await sendEmail(contacts.email,subject,message);results.email=true;}
      if(m==='telegram'&&contacts.telegram){await sendTelegram(contacts.telegram,message);results.telegram=true;}
      if(m==='sms'&&contacts.phone){await sendSMS(contacts.phone,message);results.sms=true;}
      if(m==='max'&&contacts.max_id){await sendMAX(contacts.max_id,message);results.max=true;}
      if(m==='whatsapp'&&contacts.whatsapp){await sendWhatsApp(contacts.whatsapp,message);results.whatsapp=true;}
    }catch(err){console.error(`[Notification] Ошибка ${m}:`,err.message);results[m]=false;}
  }
  return results;
}

async function sendEmail(to,subject,text){
  // РАСКОММЕНТИРУЙТЕ: npm install nodemailer + .env SMTP_HOST SMTP_PORT SMTP_SECURE SMTP_USER SMTP_PASS
  const nodemailer=require('nodemailer');
  const t=nodemailer.createTransport({host:process.env.SMTP_HOST||'smtp.yandex.ru',port:Number(process.env.SMTP_PORT)||465,secure:process.env.SMTP_SECURE!=='false',auth:{user:process.env.SMTP_USER,pass:process.env.SMTP_PASS}});
  await t.sendMail({from:process.env.SMTP_USER,to,subject,text});
  console.log(`📧 [EMAIL → ${to}] отправлено`); return;
  
  console.log(`📧 [EMAIL → ${to}] (не настроен)`);
}

async function sendTelegram(chatId,message){
  const token=process.env.TELEGRAM_BOT_TOKEN||getSetting('notify_telegram_token','');
  if(!token){console.log(`✈️ [TELEGRAM → ${chatId}] токен не задан`);return;}
  /* РАСКОММЕНТИРУЙТЕ Node 18+:
  const r=await fetch(`https://api.telegram.org/bot${token}/sendMessage`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({chat_id:chatId,text:message,parse_mode:'HTML'})});
  const d=await r.json();if(!d.ok)throw new Error(d.description);
  console.log(`✈️ [TELEGRAM → ${chatId}] отправлено`); return;
  */
  console.log(`✈️ [TELEGRAM → ${chatId}] (раскомментируйте fetch)`);
}

async function sendMAX(chatId,message){
  const token=process.env.MAX_BOT_TOKEN||getSetting('max_bot_token','');
  if(!token){console.log(`📱 [MAX → ${chatId}] токен не задан`);return;}
  /* РАСКОММЕНТИРУЙТЕ Node 18+:
  // Документация: https://dev.max.ru/
  const r=await fetch(`https://botapi.max.ru/sendMessage?access_token=${token}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({recipient:{chat_id:chatId},message:{text:message}})});
  const d=await r.json();if(!d.message)throw new Error(JSON.stringify(d));
  console.log(`📱 [MAX → ${chatId}] отправлено`); return;
  */
  console.log(`📱 [MAX → ${chatId}] (раскомментируйте fetch)`);
}

async function sendWhatsApp(to,message){
  const phoneId=process.env.WHATSAPP_PHONE_ID||getSetting('whatsapp_phone_id','');
  const token=process.env.WHATSAPP_TOKEN||getSetting('whatsapp_api_token','');
  if(!phoneId||!token){console.log(`💬 [WHATSAPP → ${to}] не настроен`);return;}
  /* РАСКОММЕНТИРУЙТЕ Node 18+ (Meta Cloud API — 1000 разговоров/мес бесплатно):
  const r=await fetch(`https://graph.facebook.com/v19.0/${phoneId}/messages`,{method:'POST',headers:{'Content-Type':'application/json','Authorization':`Bearer ${token}`},body:JSON.stringify({messaging_product:'whatsapp',to:to.replace(/\D/g,''),type:'text',text:{body:message}})});
  const d=await r.json();if(d.error)throw new Error(d.error.message);
  console.log(`💬 [WHATSAPP → ${to}] отправлено`); return;
  */
  console.log(`💬 [WHATSAPP → ${to}] (раскомментируйте fetch)`);
}

async function sendSMS(phone,message){
  /* РАСКОММЕНТИРУЙТЕ: npm install axios + .env SMSC_LOGIN SMSC_PASSWORD
  const axios=require('axios');
  const{data}=await axios.get(`https://smsc.ru/sys/send.php?${new URLSearchParams({login:process.env.SMSC_LOGIN,psw:process.env.SMSC_PASSWORD,phones:phone.replace(/\D/g,''),mes:message,charset:'utf-8',fmt:3})}`);
  if(data.error_code)throw new Error(data.error);
  console.log(`📱 [SMS → ${phone}] отправлено`); return;
  */
  console.log(`📱 [SMS → ${phone}] (не настроен)`);
}

module.exports={sendNotification};
