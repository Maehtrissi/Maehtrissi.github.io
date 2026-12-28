/*
 * Sponti – Eingaben beginnen automatisch mit einem Grossbuchstaben
 *
 * «yoga am see» wird beim Tippen zu «Yoga am see». Nur der allererste
 * Buchstabe eines leeren Textfelds wird angepasst, der Rest bleibt wie getippt.
 * Wer ihn danach wieder klein schreibt (z. B. bei einem Firmennamen), behält ihn klein.
 * Ausgenommen: E-Mail, Links, Passwörter, Codes, Zahlen und Suchfelder
 * sowie Felder mit autocapitalize="none".
 */
(()=>{
'use strict';
if(window.__spontiGrossschreibung)return;
window.__spontiGrossschreibung=true;

// Sichtbar gemachte Passwörter (sponti-password-eye.js) sind auch type="text".
const NO_NAME=/passw|mail|url|website|link|code|iban|search|such/i;
const NO_AUTOCOMPLETE=/password|email|username|url|one-time-code|postal-code|tel|cc-/i;
const NO_INPUTMODE=/numeric|decimal|tel|email|url|search/i;
const LINK_OR_MAIL=/^\S*(@|:\/\/|www\.)/i;

function applies(el){
 if(!(el instanceof HTMLTextAreaElement)&&!(el instanceof HTMLInputElement&&el.type==='text'))return false;
 return !el.readOnly&&!/^(none|off)$/i.test(el.getAttribute('autocapitalize')||'')
  &&!NO_NAME.test(el.name+' '+el.id)
  &&!NO_AUTOCOMPLETE.test(el.getAttribute('autocomplete')||'')
  &&!NO_INPUTMODE.test(el.getAttribute('inputmode')||'');
}

let field=null;      // Feld, in dem gerade getippt wird
let fresh=false;     // Die laufende Eingabe beginnt ein leeres (oder ganz ersetztes) Feld
let automatic='';    // Buchstabe, den wir zuletzt gross gemacht haben
let keepSmall='';    // Diesen Buchstaben hat die Person selbst wieder klein gewollt

function capitalize(el){
 const first=el.value.charAt(0),big=first.toLocaleUpperCase('de-CH');
 if(big===first||big.length!==1||first===keepSmall||LINK_OR_MAIL.test(el.value))return false;
 // Eingefügter Text mit eigener Schreibweise wie «iPhone» bleibt.
 const word=/^\S+/.exec(el.value)[0];
 if(word!==word.toLocaleLowerCase('de-CH'))return false;
 // Die Schreibmarke bleibt, wo sie ist ('preserve' würde den Buchstaben markieren).
 const {selectionStart,selectionEnd}=el;
 el.setRangeText(big,0,1);
 el.setSelectionRange(selectionStart,selectionEnd);
 automatic=big;
 return true;
}

document.addEventListener('focusin',event=>{
 field=event.target;fresh=false;automatic='';keepSmall='';
 // Bildschirmtastaturen schalten damit selbst auf Gross.
 if(applies(field)&&!field.hasAttribute('autocapitalize'))field.setAttribute('autocapitalize','sentences');
},true);

document.addEventListener('beforeinput',event=>{
 const el=event.target;
 if(event.isComposing&&fresh)return;
 fresh=false;
 if(el!==field||!applies(el))return;
 const all=el.selectionStart===0&&el.selectionEnd===el.value.length;
 // Unser Grossbuchstabe wird gleich gelöscht oder ersetzt: nicht nochmals eingreifen.
 if(automatic&&el.value===automatic&&(all||/^delete/.test(event.inputType)))keepSmall=automatic.toLocaleLowerCase('de-CH');
 fresh=all&&/^insert/.test(event.inputType);
},true);

document.addEventListener('input',event=>{
 // Während die Tastatur ein Wort zusammensetzt (Android), erst danach anpassen.
 if(!fresh||event.target!==field||event.isComposing)return;
 fresh=false;
 capitalize(field);
},true);

document.addEventListener('compositionend',event=>{
 if(!fresh||event.target!==field)return;
 fresh=false;
 if(capitalize(field))field.dispatchEvent(new Event('input',{bubbles:true}));
},true);
})();
