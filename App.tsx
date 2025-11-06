import React, { useState, useEffect, useRef, useCallback } from 'react';
import { MindMapData } from './types';
import { generateMindMap, generateSpeech } from './services/geminiService';
import MindMap from './components/MindMap';
import Loader from './components/Loader';
import { MOTIVATIONAL_QUOTES, ADVICE_QUOTES } from './constants';
import { AudioIcon, CalendarIcon, CloudIcon, MusicOnIcon, MusicOffIcon, AboutIcon } from './components/icons';
import { decode, decodeAudioData } from './utils/audio';

// AboutModal Component defined outside App to prevent re-creation on re-renders
const AboutModal: React.FC<{ onClose: () => void }> = ({ onClose }) => (
  <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 transition-opacity duration-300">
    <div className="bg-[#FFFACD] p-8 rounded-2xl shadow-2xl max-w-sm text-center text-gray-700 m-4">
      <h2 className="text-xl md:text-2xl font-bold mb-4">MindCanvas</h2>
      <p className="text-base md:text-lg">
        “Because every idea deserves to be drawn, not forgotten. 🌸”
      </p>
      <button
        onClick={onClose}
        className="mt-6 bg-[#E6E6FA] hover:bg-purple-300 text-gray-700 font-bold py-2 px-4 rounded-full transition-colors duration-300"
      >
        Close
      </button>
    </div>
  </div>
);


export default function App() {
  const [idea, setIdea] = useState('');
  const [mindMapData, setMindMapData] = useState<MindMapData | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [quote, setQuote] = useState('');
  const [isMusicPlaying, setIsMusicPlaying] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [showAbout, setShowAbout] = useState(false);
  
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);

  useEffect(() => {
    setQuote(MOTIVATIONAL_QUOTES[Math.floor(Math.random() * MOTIVATIONAL_QUOTES.length)]);
    // A stable URL for background music from the Free Music Archive.
    audioRef.current = new Audio('https://files.freemusicarchive.org/storage-freemusicarchive-org/music/no_curator/Scott_Holmes/Inspiring__Upbeat_Music/Scott_Holmes_-_05_-_Little_Idea.mp3');
    audioRef.current.loop = true;
    // AudioContext for TTS will be initialized on first use inside handleListenToAdvice for mobile compatibility.
  }, []);

  const handleOrganizeIdea = async () => {
    if (!idea.trim()) {
      setError('Please enter an idea to organize.');
      return;
    }
    setIsLoading(true);
    setError(null);
    setMindMapData(null);
    try {
      const data = await generateMindMap(idea);
      setMindMapData(data);
    } catch (err) {
      console.error(err);
      setError('Sorry, I couldn\'t organize this idea. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleListenToAdvice = useCallback(async () => {
    setIsSpeaking(true);
    try {
      // Lazy initialization of AudioContext on user interaction for mobile compatibility.
      if (!audioContextRef.current) {
        audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
      }
      
      // Always try to resume the context, as it might be suspended by the browser.
      if (audioContextRef.current.state === 'suspended') {
        await audioContextRef.current.resume();
      }

      const randomAdvice = ADVICE_QUOTES[Math.floor(Math.random() * ADVICE_QUOTES.length)];
      const audioData = await generateSpeech(randomAdvice);

      if (audioData && audioContextRef.current) {
        const audioBuffer = await decodeAudioData(
          decode(audioData),
          audioContextRef.current,
          24000,
          1
        );
        const source = audioContextRef.current.createBufferSource();
        source.buffer = audioBuffer;
        source.connect(audioContextRef.current.destination);
        source.start();
        source.onended = () => setIsSpeaking(false);
      } else {
        setIsSpeaking(false);
      }
    } catch (err) {
      console.error("Audio advice error:", err);
      setError("Couldn't generate audio advice. Please try again.");
      setIsSpeaking(false);
    }
  }, []);

  const toggleMusic = () => {
    if (audioRef.current) {
      if (isMusicPlaying) {
        audioRef.current.pause();
      } else {
        audioRef.current.play().catch(e => console.error("Audio play failed:", e));
      }
      setIsMusicPlaying(!isMusicPlaying);
    }
  };

  const handleSaveAsJson = () => {
    if (!mindMapData) return;

    const jsonString = JSON.stringify(mindMapData, null, 2);
    const blob = new Blob([jsonString], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const fileName = `${mindMapData.mainIdea.toLowerCase().replace(/[^a-z0-9]/g, '-').replace(/-+/g, '-')}.json`;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleSaveAsIcs = () => {
    if (!mindMapData) return;

    const formatDate = (date: Date) => {
      return date.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
    };

    const now = new Date();
    const startTime = formatDate(now);
    const endTime = formatDate(new Date(now.getTime() + 60 * 60 * 1000)); // 1 hour later

    let description = '';
    mindMapData.branches.forEach(branch => {
      description += `${branch.title}:\\n`;
      branch.subpoints.forEach(subpoint => {
        description += `  - ${subpoint}\\n`;
      });
      description += '\\n';
    });

    description = description.replace(/\n/g, '\\n');

    const icsContent = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//MindCanvas//EN',
      'BEGIN:VEVENT',
      `UID:${Date.now()}@mindcanvas.app`,
      `DTSTAMP:${startTime}`,
      `DTSTART:${startTime}`,
      `DTEND:${endTime}`,
      `SUMMARY:${mindMapData.mainIdea}`,
      `DESCRIPTION:${description}`,
      'END:VEVENT',
      'END:VCALENDAR'
    ].join('\r\n');

    const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const fileName = `${mindMapData.mainIdea.toLowerCase().replace(/[^a-z0-9]/g, '-').replace(/-+/g, '-')}.ics`;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };
  
  const renderContent = () => {
    if (isLoading) {
      return <Loader />;
    }
    if (mindMapData) {
      return <MindMap data={mindMapData} />;
    }
    return (
      <div className="w-full max-w-2xl mx-auto flex flex-col items-center">
        <textarea
          value={idea}
          onChange={(e) => setIdea(e.target.value)}
          placeholder="Describe your idea or project here... a business plan, a story plot, a vacation itinerary..."
          className="w-full h-48 p-4 bg-white/70 rounded-2xl shadow-inner focus:ring-2 focus:ring-[#E6E6FA] focus:outline-none transition-all duration-300 text-gray-700 placeholder-gray-500 resize-none text-base md:text-lg"
        />
        {error && <p className="text-red-500 mt-4 text-center">{error}</p>}
        <button
          onClick={handleOrganizeIdea}
          disabled={isLoading}
          className="mt-6 bg-[#FFFACD] hover:bg-yellow-200 text-gray-800 font-bold py-3 px-6 md:px-8 rounded-full shadow-lg transform hover:scale-105 transition-all duration-300 text-lg md:text-xl"
        >
          🎨 Organize My Idea
        </button>
        <p className="mt-8 text-center text-gray-500 italic text-base md:text-lg">
          {quote}
        </p>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-[#FDF6E3] text-gray-800 flex flex-col p-4 md:p-8 relative">
      <header className="w-full flex justify-between items-center mb-8">
        <h1 className="text-3xl md:text-4xl font-bold text-gray-700">MindCanvas</h1>
        <div>
          <button onClick={toggleMusic} className="p-2 rounded-full hover:bg-black/10 transition-colors">
            {isMusicPlaying ? <MusicOnIcon /> : <MusicOffIcon />}
          </button>
           <button onClick={() => setShowAbout(true)} className="p-2 rounded-full hover:bg-black/10 transition-colors ml-2">
            <AboutIcon />
          </button>
        </div>
      </header>

      <main className="flex-grow flex items-center justify-center">
        {renderContent()}
      </main>
      
      {mindMapData && !isLoading && (
        <footer className="fixed bottom-4 left-1/2 -translate-x-1/2 w-[calc(100%-2rem)] max-w-md mx-auto p-2 z-10">
           <div className="bg-white/80 backdrop-blur-sm rounded-full shadow-lg flex justify-around items-center p-2">
             <button
              onClick={handleListenToAdvice}
              disabled={isSpeaking}
              className="flex items-center gap-2 px-3 py-2 sm:px-4 rounded-full bg-[#FFFACD] hover:bg-yellow-200 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
             >
              <AudioIcon /> <span className="hidden sm:inline">{isSpeaking ? 'Listening...' : "Nanou's Advice"}</span>
             </button>
             <button
               onClick={handleSaveAsJson}
               className="flex items-center gap-2 px-3 py-2 sm:px-4 rounded-full bg-[#E6E6FA] hover:bg-purple-300 transition-colors"
             >
               <CloudIcon /> <span className="hidden sm:inline">Save as JSON</span>
             </button>
             <button
               onClick={handleSaveAsIcs}
               className="flex items-center gap-2 px-3 py-2 sm:px-4 rounded-full bg-[#E6E6FA] hover:bg-purple-300 transition-colors"
             >
               <CalendarIcon /> <span className="hidden sm:inline">Add to Calendar</span>
             </button>
           </div>
        </footer>
      )}

      {showAbout && <AboutModal onClose={() => setShowAbout(false)} />}
    </div>
  );
}