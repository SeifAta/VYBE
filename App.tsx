import React, { useState, useEffect } from "react";
import { MALE_QUESTIONS, FEMALE_QUESTIONS } from "./constants";
import { Button } from "./netlify/components/Button";
import { VirtualTryOn } from "./netlify/components/VirtualTryOn";
import { Outfit } from "./types";

type AnswerMap = { [questionId: number]: string };
type Gender = 'male' | 'female';

const VIBE_AXES = ['Formality', 'Palette', 'Fit', 'Mood', 'Influence', 'Accessories'];

export default function App() {
  const [gender, setGender] = useState<Gender>('female');
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [answers, setAnswers] = useState<AnswerMap>({});
  // prediction can be a string (fallback) or an object (structured analysis)
  const [prediction, setPrediction] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [showTryOn, setShowTryOn] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Determine which question set to use
  const questions = gender === 'male' ? MALE_QUESTIONS : FEMALE_QUESTIONS;
  const currentQuestion = questions[currentQuestionIndex];

  // Reset progress when gender changes
  useEffect(() => {
    setCurrentQuestionIndex(0);
    setAnswers({});
    setPrediction(null);
    setError(null);
  }, [gender]);

  // Handle option click (Select & Auto-advance)
  const handleOptionClick = (questionId: number, optionId: string) => {
    setAnswers(prev => ({ ...prev, [questionId]: optionId }));
    setError(null);
    
    // Auto-advance after a brief delay for visual feedback, unless it's the last question
    if (currentQuestionIndex < questions.length - 1) {
      setTimeout(() => {
        setCurrentQuestionIndex(prev => prev + 1);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }, 350); 
    }
  };

  const handlePrev = () => {
    if (currentQuestionIndex > 0) {
      setCurrentQuestionIndex(prev => prev - 1);
    }
  };

  // Submit quiz to backend
  const handleSubmit = async () => {
    if (Object.keys(answers).length < questions.length) {
      alert("Please answer all questions.");
      return;
    }

    setLoading(true);
    setPrediction(null);
    setError(null);

    try {
      // Construct payload exactly as backend expects
      const payload = {
        answers: questions.map((q) => {
          const selectedOption = q.options.find((opt) => opt.id === answers[q.id]);
          return {
            questionId: q.id,
            vector: selectedOption?.vector || []
          };
        }),
        user_id: gender // 🔑 use "user_id" instead of "gender"
      };

      // Connect to Docker Space Backend (No Gradio)
      const response = await fetch("https://seifataa-vybe-engine.hf.space/predict", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        throw new Error(`Server returned ${response.status}`);
      }

      const rawData = await response.json();
      
      let finalPrediction = rawData;

      // Unpack if wrapped in "prediction" key
      if (rawData.prediction) {
        try {
          // If it's a stringified JSON inside the prediction key
          if (typeof rawData.prediction === 'string') {
             // Check if it looks like an object
             if (rawData.prediction.trim().startsWith('{')) {
               finalPrediction = JSON.parse(rawData.prediction);
             } else {
               finalPrediction = rawData.prediction; // Just text
             }
          } else {
             finalPrediction = rawData.prediction; // Already an object
          }
        } catch (e) {
          finalPrediction = rawData.prediction;
        }
      } else if (typeof rawData === 'string' && rawData.trim().startsWith('{')) {
         // Double encoded check
         try {
            finalPrediction = JSON.parse(rawData);
         } catch (e) {}
      }

      setPrediction(finalPrediction);
    } catch (err: any) {
      console.error(err);
      let msg = err.message || "Try again later.";
      setError(`Vibe check failed: ${msg}`);
    } finally {
      setLoading(false);
    }
  };

  const isComplete = Object.keys(answers).length === questions.length;
  const isLastQuestion = currentQuestionIndex === questions.length - 1;
  const progress = ((currentQuestionIndex + (prediction ? 1 : 0)) / questions.length) * 100;

  const getPredictedOutfit = (): Outfit => {
    let description = "A stylish outfit based on your quiz results.";
    
    if (prediction) {
      if (typeof prediction === 'string') {
        description = prediction;
      } else if (prediction.primary_vibe) {
        // Construct a rich description for the image generator
        description = `A fashion-forward ${prediction.primary_vibe} outfit.`;
        if (prediction.secondary_vibe) description += ` Influences of ${prediction.secondary_vibe}.`;
        if (prediction.tertiary_vibe) description += ` Subtle notes of ${prediction.tertiary_vibe}.`;
      }
    }

    return {
      name: "Your Custom VYBE",
      description: description
    };
  };

  const renderPredictionContent = () => {
    if (!prediction) return null;

    // Helper to render simple text fallback
    if (typeof prediction === 'string') {
      return (
         <div className="bg-white/5 backdrop-blur-md rounded-2xl p-6 border border-white/10">
            <pre className="text-vybe-lime text-sm font-mono whitespace-pre-wrap leading-relaxed overflow-x-auto">
              {prediction}
            </pre>
         </div>
      );
    }

    // Structured rendering
    const { primary_vibe, secondary_vibe, tertiary_vibe, confidence, user_vibe_vector } = prediction;

    return (
      <div className="space-y-8 animate-in fade-in zoom-in duration-700">
        {/* Main Vibe Card */}
        <div className="bg-white/10 backdrop-blur-md rounded-3xl p-8 border border-white/10 text-center relative overflow-hidden group hover:bg-white/15 transition-all duration-500">
          <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-vybe-lime via-white to-vybe-lime opacity-50"></div>
          <p className="text-vybe-lilac text-xs font-bold tracking-[0.3em] uppercase mb-4">Dominant Aesthetic</p>
          <h2 className="text-3xl md:text-5xl font-serif italic text-white mb-4 leading-tight">
            {primary_vibe || "Undetermined Vibe"}
          </h2>
          {confidence && (
            <div className="flex justify-center">
              <span className="px-4 py-1.5 rounded-full bg-vybe-lime/20 text-vybe-lime text-[10px] font-bold border border-vybe-lime/30 tracking-widest uppercase">
                 {(confidence * 100).toFixed(0)}% Confidence Match
              </span>
            </div>
          )}
        </div>

        {/* Secondary Vibes */}
        {(secondary_vibe || tertiary_vibe) && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {secondary_vibe && (
              <div className="bg-white/5 p-6 rounded-2xl border border-white/5 hover:border-white/20 transition-colors">
                <p className="text-gray-400 text-[10px] uppercase tracking-widest mb-2 font-bold">Secondary Influence</p>
                <p className="text-xl font-serif text-gray-200">{secondary_vibe}</p>
              </div>
            )}
            {tertiary_vibe && (
              <div className="bg-white/5 p-6 rounded-2xl border border-white/5 hover:border-white/20 transition-colors">
                <p className="text-gray-400 text-[10px] uppercase tracking-widest mb-2 font-bold">Undertones</p>
                <p className="text-xl font-serif text-gray-200">{tertiary_vibe}</p>
              </div>
            )}
          </div>
        )}

        {/* Style DNA Vector */}
        {user_vibe_vector && Array.isArray(user_vibe_vector) && (
          <div className="bg-black/20 rounded-3xl p-8 border border-white/5">
            <h4 className="text-white font-serif italic text-2xl mb-8 text-center">Style DNA Analysis</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-12 gap-y-6">
                {VIBE_AXES.map((label, i) => {
                    const value = user_vibe_vector[i] || 0;
                    return (
                        <div key={label} className="space-y-2">
                            <div className="flex justify-between text-xs text-gray-400 uppercase tracking-wider font-bold">
                                <span>{label}</span>
                                <span>{(value * 100).toFixed(0)}%</span>
                            </div>
                            <div className="h-2 bg-gray-800 rounded-full overflow-hidden">
                                <div 
                                    className="h-full bg-gradient-to-r from-vybe-lilac to-vybe-lime shadow-[0_0_10px_rgba(216,180,254,0.5)] transition-all duration-1000 ease-out"
                                    style={{ width: `${value * 100}%` }}
                                />
                            </div>
                        </div>
                    );
                })}
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-vybe-cream py-12 px-4 sm:px-6">
      <div className="max-w-3xl mx-auto bg-white rounded-3xl shadow-xl overflow-hidden border border-gray-100 min-h-[600px] flex flex-col">
        {/* Header Section */}
        <div className="bg-vybe-black text-white p-8 text-center relative overflow-hidden flex-shrink-0">
          <div className="absolute top-0 right-0 w-32 h-32 bg-vybe-lilac/10 rounded-full -mr-16 -mt-16 blur-2xl"></div>
          <div className="absolute bottom-0 left-0 w-32 h-32 bg-vybe-lime/10 rounded-full -ml-16 -mb-16 blur-2xl"></div>
          
          <h1 className="text-4xl font-serif font-bold mb-2 tracking-tighter italic">VYBE</h1>
          <p className="text-vybe-lilac font-semibold tracking-[0.3em] uppercase text-[10px]">Style Prediction Engine</p>
        </div>

        {/* Progress Bar */}
        {!prediction && (
          <div className="w-full bg-gray-100 h-1.5 relative">
            <div 
              className="h-full bg-gradient-to-r from-vybe-lilac to-vybe-lime transition-all duration-500 ease-out"
              style={{ width: `${((currentQuestionIndex + 1) / questions.length) * 100}%` }}
            ></div>
          </div>
        )}

        <div className="p-8 flex-grow flex flex-col">
          {/* Main Content Area */}
          {!prediction ? (
            <div className="flex-grow flex flex-col justify-between">
              
              {/* Top Controls: Gender & Counter */}
              <div className="flex justify-between items-center mb-8">
                 <div className="flex gap-2">
                    <button
                      onClick={() => setGender('female')}
                      className={`text-[10px] font-bold uppercase tracking-widest px-4 py-2 rounded-full transition-all ${gender === 'female' ? 'bg-vybe-black text-white shadow-md' : 'bg-gray-100 text-gray-400 hover:bg-gray-200'}`}
                    >
                      Women's
                    </button>
                    <button
                      onClick={() => setGender('male')}
                      className={`text-[10px] font-bold uppercase tracking-widest px-4 py-2 rounded-full transition-all ${gender === 'male' ? 'bg-vybe-black text-white shadow-md' : 'bg-gray-100 text-gray-400 hover:bg-gray-200'}`}
                    >
                      Men's
                    </button>
                 </div>
                 <span className="text-xs font-serif italic text-gray-400">
                    Question {currentQuestionIndex + 1} <span className="text-gray-300">/</span> {questions.length}
                 </span>
              </div>

              {/* Question Card */}
              <div key={currentQuestionIndex} className="animate-in fade-in slide-in-from-right-8 duration-500 fill-mode-both">
                <h2 className="text-3xl md:text-4xl font-serif font-bold text-vybe-black mb-10 leading-tight">
                  {currentQuestion.text}
                </h2>
                
                <div className="grid grid-cols-1 gap-4">
                  {currentQuestion.options.map((opt, idx) => {
                    const isSelected = answers[currentQuestion.id] === opt.id;
                    return (
                      <button
                        key={opt.id}
                        onClick={() => handleOptionClick(currentQuestion.id, opt.id)}
                        className={`
                          w-full text-left relative flex items-center p-5 rounded-2xl border-2 transition-all duration-200 group outline-none
                          ${isSelected 
                            ? 'border-vybe-black bg-vybe-black text-white shadow-xl scale-[1.01]' 
                            : 'border-transparent bg-gray-50 hover:bg-white hover:border-gray-200 hover:shadow-lg hover:-translate-y-0.5'}
                        `}
                        style={{ animationDelay: `${idx * 75}ms` }}
                      >
                        <div className={`
                          w-6 h-6 rounded-full border-2 mr-5 flex items-center justify-center transition-all duration-300 flex-shrink-0
                          ${isSelected ? 'border-vybe-lilac bg-vybe-lilac' : 'border-gray-300 group-hover:border-gray-400'}
                        `}>
                          {isSelected && <div className="w-2.5 h-2.5 rounded-full bg-vybe-black" />}
                        </div>
                        <span className={`text-lg font-medium transition-colors duration-200 ${isSelected ? 'text-white' : 'text-vybe-black'}`}>
                          {opt.text}
                        </span>
                        
                        {/* Chevron for affordance */}
                        <svg 
                            xmlns="http://www.w3.org/2000/svg" 
                            className={`ml-auto h-5 w-5 transition-all duration-300 ${isSelected ? 'text-vybe-lime opacity-100 translate-x-0' : 'text-gray-300 opacity-0 -translate-x-2 group-hover:opacity-100 group-hover:translate-x-0'}`} 
                            fill="none" 
                            viewBox="0 0 24 24" 
                            stroke="currentColor"
                        >
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                        </svg>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Navigation Buttons */}
              <div className="mt-12 flex justify-between items-center border-t border-gray-100 pt-8 h-20">
                <button 
                  onClick={handlePrev}
                  className={`flex items-center gap-2 text-sm font-bold uppercase tracking-widest transition-colors ${currentQuestionIndex === 0 ? 'invisible' : 'text-gray-400 hover:text-vybe-black'}`}
                >
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
                  Back
                </button>

                {isLastQuestion && (
                  <Button 
                    onClick={handleSubmit}
                    disabled={loading || !answers[currentQuestion.id]}
                    className="px-10 py-4 shadow-xl text-lg animate-in zoom-in duration-300"
                  >
                    {loading ? (
                       <span className="flex items-center gap-2">
                         <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
                         Analyzing Style...
                       </span>
                    ) : "Reveal My Vibe"}
                  </Button>
                )}
              </div>
            </div>
          ) : (
            // Result View
            <div className="animate-in slide-in-from-bottom-10 duration-700">
               {error && (
                <div className="mb-6 p-4 bg-red-50 text-red-600 rounded-2xl border border-red-100 font-bold text-sm text-center">
                  {error}
                </div>
              )}
              
              <div className="bg-vybe-black rounded-[2rem] p-8 md:p-10 shadow-2xl overflow-hidden relative text-white">
                 <div className="absolute top-0 right-0 -mt-10 -mr-10 w-40 h-40 bg-vybe-lime blur-[80px] opacity-20"></div>
                 <div className="absolute bottom-0 left-0 -mb-10 -ml-10 w-40 h-40 bg-vybe-lilac blur-[80px] opacity-20"></div>
                 
                 <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4 relative z-10">
                    <div>
                      <h3 className="text-vybe-lilac font-serif italic text-3xl">The Verdict</h3>
                    </div>
                    <Button onClick={() => setShowTryOn(true)} variant="secondary" className="shadow-lg text-xs py-2 px-4">
                      Visualize Look
                    </Button>
                 </div>

                 {renderPredictionContent()}

                 <div className="mt-10 flex gap-4 justify-center relative z-10">
                   <Button 
                    variant="outline" 
                    className="border-white/20 text-white hover:bg-white hover:text-vybe-black py-2 px-6 text-sm"
                    onClick={() => { setAnswers({}); setPrediction(null); setError(null); setCurrentQuestionIndex(0); }}
                   >
                     Restart
                   </Button>
                   <Button 
                    variant="primary" 
                    className="bg-vybe-lilac text-vybe-black hover:bg-white py-2 px-6 text-sm"
                    onClick={() => { 
                      const shareText = typeof prediction === 'string' ? prediction : `My VYBE Aesthetic is: ${prediction.primary_vibe}`;
                      navigator.clipboard.writeText(shareText); 
                      alert("Vibe copied to clipboard!"); 
                    }}
                   >
                     Share
                   </Button>
                 </div>
              </div>
            </div>
          )}
        </div>
      </div>
      
      {showTryOn && prediction && (
        <VirtualTryOn 
          outfit={getPredictedOutfit()} 
          genderContext={gender} 
          onClose={() => setShowTryOn(false)} 
        />
      )}

      <footer className="mt-16 text-center text-gray-400 text-[10px] uppercase tracking-[0.4em] font-bold">
        &copy; {new Date().getFullYear()} VYBE AI
      </footer>

      <style>{`
        @keyframes gradient-x {
          0% { background-position: 0% 50%; }
          50% { background-position: 100% 50%; }
          100% { background-position: 0% 50%; }
        }
        .animate-gradient-x {
          background-size: 200% 200%;
          animation: gradient-x 3s ease infinite;
        }
      `}</style>
    </div>
  );
}
