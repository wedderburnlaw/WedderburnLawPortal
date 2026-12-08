import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { execSync } from 'child_process';

const outputDir = path.resolve('temp_dialogflow_agent');
if (fs.existsSync(outputDir)) {
  fs.rmSync(outputDir, { recursive: true, force: true });
}
fs.mkdirSync(outputDir, { recursive: true });
fs.mkdirSync(path.join(outputDir, 'intents'), { recursive: true });

// 1. package.json required by Dialogflow ES package specification
fs.writeFileSync(path.join(outputDir, 'package.json'), JSON.stringify({ version: "1.0.0" }, null, 2));

// 2. agent.json strictly matching Google Cloud Dialogflow ES standard format
const agentConfig = {
  description: "BCOS Sovereign AI Voice Receptionist & Concierge",
  language: "en",
  shortDescription: "BCOS Voice AI Concierge",
  defaultTimezone: "America/New_York",
  webhook: {
    url: "https://seventy1.net/api/dialogflow",
    available: true,
    useForDomains: false
  },
  isPrivate: true,
  mlMinConfidence: 0.3
};
fs.writeFileSync(path.join(outputDir, 'agent.json'), JSON.stringify(agentConfig, null, 2));

// Helper to make userSays array for _usersays_en.json
function makeUserSaysEn(phrases) {
  return phrases.map((p) => ({
    id: crypto.randomUUID(),
    data: [{ text: p, userDefined: false }],
    isTemplate: false,
    count: 0,
    lang: "en",
    updated: 0
  }));
}

// 3. High-Frequency Universal Telephony Intents (100% Dynamic White-Label)
// Every intent has webhook: true so our Sovereign LLM Brain answers dynamically from Firestore.
// The fallback static responses provide clean, safe answers if the network or webhook is ever unreachable.
const intents = [
  // ─── 1. WELCOME ───
  {
    name: "Default Welcome Intent",
    priority: 500000,
    phrases: [
      "hi", "hello", "hey", "hey there", "good morning", "good afternoon", "good evening",
      "who am i speaking with", "hello there", "howdy", "can you help me", "are you an ai",
      "i need some help", "anyone there", "who is this", "hi can you help me",
      "greetings", "hi there", "is someone there"
    ],
    events: [{ name: "WELCOME" }, { name: "TELEPHONY_WELCOME" }],
    webhook: true,
    responses: [
      "Hello, and thank you for calling! How can I assist you today?"
    ],
    params: []
  },

  // ─── 2. GENERAL COMPANY & SERVICES INQUIRY ───
  {
    name: "GeneralInquiry",
    priority: 750000,
    phrases: [
      "Can you tell me more about this company",
      "Tell me about this company",
      "Can you tell you more about this company",
      "Tell me about your company",
      "What do you do",
      "What does your company do",
      "Can you tell me about your services",
      "What services do you provide",
      "Tell me about seventy one",
      "Tell me about 71",
      "What is seventy one",
      "Who is seventy one",
      "What kind of business is this",
      "What do you specialize in",
      "About your company",
      "Who are you",
      "Can you tell me what you do",
      "What can you help me with",
      "Tell me about your business",
      "What does this business offer"
    ],
    events: [],
    webhook: true,
    responses: [
      "We offer full-stack web and sovereign software platforms, audio engineering, and custom digital systems. What specific project or service can I help you with?"
    ],
    params: []
  },

  // ─── 3. APPOINTMENT BOOKING & SCHEDULING ───
  {
    name: "AppointmentBooking",
    priority: 750000,
    phrases: [
      "Can I book an appointment with 71",
      "Can I book an appointment",
      "Book an appointment",
      "Schedule an appointment",
      "Can I schedule an appointment",
      "Book a session",
      "Schedule a session",
      "I want to make an appointment",
      "Can I book studio time",
      "Book studio time",
      "Schedule studio time",
      "Set up a consultation",
      "Book a consultation",
      "Make an appointment",
      "Can you book me a schedule",
      "Book a meeting",
      "Available times",
      "When can I come in",
      "Schedule consultation",
      "Book recording time",
      "I'd like to book an appointment"
    ],
    events: [],
    webhook: true,
    responses: [
      "I would be happy to help you book an appointment. What date and time works best for you?"
    ],
    params: []
  },

  // ─── 4. TRANSFER CALL / SPEAK WITH PERSON (MAX PRIORITY) ───
  {
    name: "TransferCall",
    priority: 1000000,
    phrases: [
      "Can I speak with a real person",
      "Let me talk to a human",
      "Transfer me to an operator",
      "Can someone call me back",
      "Let me talk to the owner",
      "Put me through to someone",
      "Is there a real person there",
      "Speak to a human please",
      "Talk to operator",
      "Can I get a callback",
      "I need to speak to someone right now",
      "Transfer my call",
      "Forward my call",
      "Can you forward my call to your phone",
      "Forward me to your phone number",
      "Redirect this call",
      "Can you transfer me",
      "Connect me to your phone",
      "Forward this call",
      "Redirect the call",
      "Operator",
      "Human",
      "Real person",
      "Connect me with John Loop",
      "Connect me with Jean-Luc",
      "Talk to Jean-Luc",
      "Speak with Jean-Luc",
      "Talk to the founder",
      "Talk to manager"
    ],
    events: [],
    webhook: true,
    responses: [
      "Transferring your call now. Please hold while I connect you."
    ],
    params: [
      { name: "name", dataType: "@sys.person", value: "$name" },
      { name: "phone", dataType: "@sys.phone-number", value: "$phone" }
    ]
  },

  // ─── 5. PRICING & RATES ───
  {
    name: "PricingInquiry",
    priority: 600000,
    phrases: [
      "How much does it cost",
      "What are your prices",
      "How much do you charge",
      "Rates",
      "Pricing",
      "Price list",
      "What do you charge for services",
      "How much is it"
    ],
    events: [],
    webhook: true,
    responses: [
      "We offer transparent quotes and hourly rates depending on your project. What specific service can I quote for you?"
    ],
    params: []
  },

  // ─── 6. LOCATION & CONTACT INFO ───
  {
    name: "LocationAndContact",
    priority: 600000,
    phrases: [
      "Where are you located",
      "What is your address",
      "Where is your office",
      "Where is the studio",
      "What are your hours",
      "Send contact card",
      "Text me your address"
    ],
    events: [],
    webhook: true,
    responses: [
      "I can text our official address and business details straight to your mobile phone. Would you like me to do that?"
    ],
    params: []
  },

  // ─── 7. GOODBYE & THANK YOU ───
  {
    name: "GoodbyeAndThankYou",
    priority: 750000,
    phrases: [
      "Nothing, thank you",
      "Nothing thank you",
      "No thank you",
      "No thanks",
      "That's all",
      "That is all",
      "Thank you",
      "Thanks",
      "Goodbye",
      "Bye",
      "I am all set",
      "Have a good day"
    ],
    events: [],
    webhook: true,
    responses: [
      "You're very welcome! Thank you for calling, and have a wonderful day!"
    ],
    params: []
  },

  // ─── 8. TELEPHONY NO INPUT (CALLER PAUSE / SILENCE) ───
  {
    name: "TelephonyNoInput",
    priority: 500000,
    phrases: [],
    events: [{ name: "TELEPHONY_NO_INPUT" }, { name: "actions_intent_NO_INPUT" }],
    webhook: true,
    responses: [
      "I'm still here whenever you are ready. Feel free to ask any questions or let me know how I can help."
    ],
    params: []
  },

  // ─── 9. TELEPHONY VERIFICATION (GOOGLE VOICE / PIN CAPTURE) ───
  {
    name: "TelephonyVerification",
    priority: 1000000,
    phrases: [
      "your verification code is",
      "to verify this number enter the code",
      "enter the two digit code",
      "google voice verification code",
      "your google code is",
      "please enter the code",
      "code is",
      "verification code",
      "your code is 4 2",
      "enter 4 2 on your phone",
      "enter 9 3 on your phone",
      "4 2",
      "9 3",
      "1 2 3 4 5 6",
      "this is google voice",
      "google verification code",
      "enter the code that appears on your screen",
      "to verify your phone number",
      "google voice",
      "your code is",
      "please enter your verification code",
      "enter the following code"
    ],
    events: [{ name: "TELEPHONY_VERIFICATION" }],
    webhook: true,
    responses: [
      "Verification code acknowledged."
    ],
    params: []
  },

  // ─── 10. MASTER FALLBACK INTENT (ROUTES ALL UNMATCHED PHRASES TO SOVEREIGN AI) ───
  {
    name: "Default Fallback Intent",
    priority: 500000,
    phrases: [],
    events: [],
    webhook: true,
    fallbackIntent: true,
    responses: [
      "I want to make sure I get that right for you. How can I help you today?"
    ],
    params: []
  }
];

// Serialize intents and separated _usersays_en.json files
intents.forEach(intent => {
  const intentFile = path.join(outputDir, 'intents', `${intent.name}.json`);

  const intentDef = {
    id: crypto.randomUUID(),
    name: intent.name,
    auto: true,
    contexts: [],
    responses: [
      {
        resetContexts: false,
        action: intent.name === 'Default Welcome Intent' ? 'input.welcome' : (intent.name === 'Default Fallback Intent' ? 'input.unknown' : intent.name.replace(/\s+/g, '_')),
        affectedContexts: [],
        parameters: (intent.params || []).map(p => ({
          name: p.name,
          dataType: p.dataType,
          value: p.value,
          isList: false
        })),
        messages: (intent.responses && intent.responses.length > 0) ? [
          {
            type: 0,
            lang: "en",
            speech: intent.responses
          }
        ] : [],
        defaultResponsePlatforms: {}
      }
    ],
    priority: intent.priority || 500000,
    webhookUsed: intent.webhook,
    webhookForSlotFilling: false,
    fallbackIntent: intent.fallbackIntent === true,
    events: intent.events || []
  };

  fs.writeFileSync(intentFile, JSON.stringify(intentDef, null, 2));

  // Write _usersays_en.json file (even empty array for fallback) so Dialogflow imports cleanly
  const userSaysFile = path.join(outputDir, 'intents', `${intent.name}_usersays_en.json`);
  fs.writeFileSync(userSaysFile, JSON.stringify(makeUserSaysEn(intent.phrases || []), null, 2));
});

console.log(`Generated ${intents.length} high-frequency universal telephony intents with separated _usersays_en.json files.`);

// 4. Create zip matching exact structure of Google Cloud Dialogflow ES agent zip
const zipPath = path.resolve('public/dialogflow-agent-71.zip');
if (fs.existsSync(zipPath)) {
  fs.unlinkSync(zipPath);
}

const pythonScript = `
import os
import zipfile

output_dir = r"${outputDir}"
zip_path = r"${zipPath}"

with zipfile.ZipFile(zip_path, 'w', zipfile.ZIP_DEFLATED) as zf:
    for root, dirs, files in os.walk(output_dir):
        for file in files:
            full_path = os.path.join(root, file)
            rel_path = os.path.relpath(full_path, output_dir).replace('\\\\', '/')
            zf.write(full_path, rel_path)

print("Packed cleanly into:", zip_path)
`;

try {
  fs.writeFileSync('temp_pack.py', pythonScript);
  execSync('python temp_pack.py', { stdio: 'inherit' });
  fs.unlinkSync('temp_pack.py');
} catch (e) {
  console.error("Failed to pack agent zip:", e);
} finally {
  fs.rmSync(outputDir, { recursive: true, force: true });
}

// Copy to user's Downloads and to Business-Core-OS-Template
try {
  const downloadsPath = path.resolve('C:\\Users\\71\\Downloads\\dialogflow-agent-71.zip');
  fs.copyFileSync(zipPath, downloadsPath);
  console.log("Copied agent package to Downloads:", downloadsPath);

  const bcosTemplatePath = path.resolve('..\\Business-Core-OS-Template\\public\\dialogflow-agent.zip');
  if (fs.existsSync(path.dirname(bcosTemplatePath))) {
    fs.copyFileSync(zipPath, bcosTemplatePath);
    console.log("Copied agent package to Business-Core-OS-Template:", bcosTemplatePath);
  }
} catch (e) {
  console.warn("Notice: could not copy to destination folder:", e.message);
}
