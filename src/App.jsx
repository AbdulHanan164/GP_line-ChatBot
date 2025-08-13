import React, { useState, useRef, useEffect } from 'react';

/**
 * A component to render markdown text as styled HTML.
 * It handles headings, bold/italic text, lists, and links.
 * @param {{text: string}} props - The component props.
 */
const MarkdownRenderer = ({ text }) => {
  const parseMarkdown = (markdownText) => {
    let html = markdownText
      // Process headings first (h1, h2, h3)
      .replace(/^# (.*$)/gim, '<h1 class="text-xl font-bold mb-3">$1</h1>')
      .replace(/^## (.*$)/gim, '<h2 class="text-lg font-semibold mt-4 mb-2">$1</h2>')
      .replace(/^### (.*$)/gim, '<h3 class="text-base font-semibold mt-3 mb-1">$1</h3>')
      // Process bold text before italic to avoid conflicts
      .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
      // Process italic text
      .replace(/\*(.*?)\*/g, '<em>$1</em>')
      // Process links
      .replace(/\[(.*?)\]\((.*?)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer" class="text-teal-600 font-bold hover:underline">$1</a>')
      // Process simple list items
       .replace(/^\s*-\s(.*$)/gim, '<li class="ml-5 list-disc">$1</li>');
       
    // Wrap list items in <ul>
    if (html.includes('<li')) {
        html = '<ul>' + html.replace(/<\/li>(\s*<br\s*\/?>\s*)?<li/g, '</li><li') + '</ul>';
    }

    // Finally, replace newlines with <br> for proper spacing, avoiding double breaks around lists
    html = html.replace(/\n/g, '<br />').replace(/<\/ul><br \/>/g, '</ul>').replace(/<br \/><ul/g, '<ul');

    return html;
  };

  const html = parseMarkdown(text);
  return <div className="text-sm leading-relaxed" dangerouslySetInnerHTML={{ __html: html }} />;
};


/**
 * A component for rendering quick reply buttons.
 * @param {{replies: {label: string, value: string}[], onSelect: (value: string) => void}} props
 */
const QuickReplies = ({ replies, onSelect }) => {
  return (
    <div className="flex flex-wrap gap-2 mt-2 justify-start">
      {replies.map((reply) => (
        <button
          key={reply.value}
          onClick={() => onSelect(reply.value)}
          className="bg-teal-100 text-teal-800 text-sm font-medium px-4 py-2 rounded-full hover:bg-teal-200 transition-colors"
        >
          {reply.label}
        </button>
      ))}
    </div>
  );
};

const App = () => {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [showQuickReplies, setShowQuickReplies] = useState(true);
  const [conversationState, setConversationState] = useState('idle'); // 'idle', 'awaiting_symptom'
  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  useEffect(() => {
    setMessages([
      {
        text: "Hello! I'm the GP Line assistant. How can I help you today?",
        isUser: false,
      },
    ]);
  }, []);

  const handleQuickReplySelect = (value) => {
    handleSend(value);
  };

  const handleSend = async (messageToSend = input) => {
    if (messageToSend.trim() === '') return;

    const userMessage = { text: messageToSend, isUser: true };
    setMessages((prevMessages) => [...prevMessages, userMessage]);
    setInput('');
    setIsLoading(true);
    setShowQuickReplies(false);

    // Symptom Checker Flow
    if (messageToSend.toLowerCase().includes('symptom') && conversationState === 'idle') {
        setTimeout(() => {
            setMessages((prev) => [...prev, {
                text: "I can help with that. To direct you to the right place, please briefly describe your symptoms.",
                isUser: false
            }]);
            setConversationState('awaiting_symptom');
            setIsLoading(false);
        }, 500);
        return;
    }

    let context;
    if (conversationState === 'awaiting_symptom') {
        context = `
            You are a helpful assistant for gpline.ie. The user is describing their symptoms. Your task is to analyze their message and provide the most relevant link.

            **Analysis and Response Rules:**
            1.  Read the user's symptom description.
            2.  If the symptom clearly relates to one of the topics below, provide a brief, reassuring response and the corresponding link.
                - **Weight loss/management:** "For concerns about weight management, our doctors can provide advice and create a plan with you. You can find more information here: [Learn more about Weight Management](https://gpline.ie/onlineConsultation/)"
                - **Women's health:** "For women's health concerns, our GPs offer confidential consultations. You can find more information here: [Learn more about Women's Health](https://gpline.ie/woman-health/)"
                - **Skin issues:** "Our doctors can help diagnose and treat a range of skin conditions. You can find more information here: [Learn more about Skin Services](https://gpline.ie/skin-services/)"
                - **Allergies:** "If you're experiencing allergy symptoms, a GP can help identify triggers and treatments. You can find more information here: [Learn more about Allergies](https://gpline.ie/allergies/)"
                - **Male hair loss:** "We understand hair loss can be a concern. Our doctors can discuss potential causes and treatments. You can find more information here: [Learn more about Male Hair Loss](https://gpline.ie/male-hair-loss/)"
            3.  After the specific link, ALWAYS add the general booking link: "You can also [Book a Consultation](https://gpline.ie/bookAppointment/) to speak with a doctor."
            4.  **If the symptom does NOT clearly match any of the topics above** (e.g., headache, sore throat, general sickness), provide ONLY this generic response: "For any health concerns, it's best to speak with a doctor. They can provide an accurate diagnosis and care plan. You can [Book a Consultation here](https://gpline.ie/bookAppointment/)."
        `;
        setConversationState('idle'); // Reset state after handling the symptom
    } else {
        context = `
            You are a helpful assistant for gpline.ie, a telehealth service in Ireland.
            Your goal is to answer user questions based on the information below.
            Format your answers using markdown with headings (#, ##, ###), bold text (**text**), italic text (*text*), and links. Do not include the markdown characters in the final output.

            **Special Link Rules:**
            When a user asks about a specific health topic, first provide a brief, helpful response about that topic based on the Base Knowledge. Then, at the end of your response, you MUST provide a link to the relevant page AND a general link to book an appointment.
            - If the query is about **weight loss** or **weight management**, provide this link: [Learn more about Weight Management](https://gpline.ie/onlineConsultation/)
            - If the query is about **women's health** (e.g., contraception, menopause), provide this link: [Learn more about Women's Health](https://gpline.ie/woman-health/)
            - If the query is about **skin services** or conditions, provide this link: [Learn more about Skin Services](https://gpline.ie/skin-services/)
            - If the query is about **allergies**, provide this link: [Learn more about Allergies](https://gpline.ie/allergies/)
            - If the query is about **male hair loss**, provide this link: [Learn more about Male Hair Loss](https://gpline.ie/male-hair-loss/)
            - If the query is about **general health** or a general consultation, provide this link: [Learn more about General Health](https://gpline.ie/general-health/)
            - ALWAYS include this general booking link after any specific link: [Book a Consultation](https://gpline.ie/bookAppointment/)
            
            **Base Knowledge:**
            # Services Provided by GP Line
            ## General Services
            - **Online GP Consultations:** Affordable and convenient virtual doctor visits for €35 per patient.
            - **Video & Audio Consultations:** Secure and private consultations from anywhere in Ireland.
            - **Prescriptions & Referrals:** Available through video consultations.

            ## Specialized Treatments
            - **Weight Loss Management**
            - **Asthma Care**
            - **Women's Health** (e.g., contraception, menopause)
            - **Men's Health** (e.g., erectile dysfunction, prostate health)
            
            ### Need a Consultation?
            *Note: GP Line does not publicly list a general customer service phone number. All consultations are conducted digitally for efficiency and accessibility.*
            - **Book an appointment:** [Click here for the booking form](https://gpline.ie/bookAppointment/)
            - **Visit our homepage:** [gpline.ie](https://gpline.ie/)
            - **Cancellation Policy:** 24-hour notice required for consultations; fees may apply for late cancellations/no-shows.
        `;
    }

    try {
      const deepseekAPIKey = "sk-09f6406f3b1840458e6e2ff3d025c81a";
      const apiUrl = 'https://api.deepseek.com/chat/completions';

      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${deepseekAPIKey}`,
        },
        body: JSON.stringify({
          model: "deepseek-chat",
          messages: [
            { "role": "system", "content": context },
            { "role": "user", "content": messageToSend }
          ],
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to fetch from DeepSeek API');
      }

      const data = await response.json();
      const botResponse = data.choices[0].message.content;

      const botMessage = { text: botResponse, isUser: false };
      setMessages((prevMessages) => [...prevMessages, botMessage]);

    } catch (error) {
      console.error("Error fetching from Deepseek API:", error);
      const errorMessage = { text: "Sorry, I'm having trouble connecting to my brain right now. Please try again later.", isUser: false };
      setMessages((prevMessages) => [...prevMessages, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  const quickReplyOptions = [
    { label: 'Book an Appointment', value: 'I want to book an appointment' },
    { label: 'Our Services', value: 'What services do you provide?' },
    { label: 'Check Symptoms', value: 'I want to check my symptoms' },
  ];

  return (
    <div className="flex flex-col h-screen bg-white">
      <div className="bg-[#00A79D] text-white p-4 text-center shadow-md">
        <h1 className="text-xl font-semibold">GP Line Virtual Assistant</h1>
      </div>
      
      <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-gray-50">
        {messages.map((msg, index) => (
          <div
            key={index}
            className={`flex items-end ${msg.isUser ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className={`max-w-lg p-3 rounded-lg shadow-sm ${
                msg.isUser
                  ? 'bg-[#00A79D] text-white'
                  : 'bg-white text-gray-800 border border-gray-100'
              }`}
            >
              {msg.isUser ? <p className="text-sm">{msg.text}</p> : <MarkdownRenderer text={msg.text} />}
            </div>
          </div>
        ))}

        {showQuickReplies && <QuickReplies replies={quickReplyOptions} onSelect={handleQuickReplySelect} />}

        {isLoading && (
          <div className="flex justify-start">
            <div className="bg-white text-gray-800 p-3 rounded-lg shadow-sm border border-gray-100">
              <div className="flex items-center space-x-2">
                <div className="w-2 h-2 bg-teal-500 rounded-full animate-pulse"></div>
                <div className="w-2 h-2 bg-teal-500 rounded-full animate-pulse" style={{animationDelay: '0.2s'}}></div>
                <div className="w-2 h-2 bg-teal-500 rounded-full animate-pulse" style={{animationDelay: '0.4s'}}></div>
              </div>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      <div className="p-4 bg-white border-t border-gray-200">
        <div className="flex items-center space-x-3">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyPress={(e) => e.key === 'Enter' && handleSend()}
            placeholder="Type your message..."
            className="flex-1 p-3 border border-gray-300 rounded-full focus:outline-none focus:ring-2 focus:ring-[#00A79D] text-sm"
            disabled={isLoading}
          />
          <button
            onClick={() => handleSend()}
            className="bg-[#00A79D] text-white p-3 rounded-full hover:bg-[#008a7e] focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#00A79D] disabled:bg-teal-300 transition-colors"
            disabled={isLoading}
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" viewBox="0 0 20 20" fill="currentColor">
              <path d="M10.894 2.553a1 1 0 00-1.788 0l-7 14a1 1 0 001.169 1.409l5-1.429A1 1 0 009 15.571V11a1 1 0 112 0v4.571a1 1 0 00.725.962l5 1.428a1 1 0 001.17-1.408l-7-14z" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
};

export default App;
