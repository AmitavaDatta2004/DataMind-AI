'use client';

import React, { useRef, useState } from 'react';
import Link from 'next/link';
import { motion, useScroll, useTransform, useInView } from 'framer-motion';
import {
  Upload, Stethoscope, Trophy, Sparkles, Brain, Code, Bot,
  Database, Eye, Zap, ArrowRight, MessageSquare, BookOpen,
  FileText, CheckCircle, LineChart, Shield, Layers, Map as MapIcon,
  ChevronDown
} from 'lucide-react';

// ─── STEP DATA ───────────────────────────────────────────────────────────────
const steps = [
  {
    number: '01',
    title: 'Drop Your Data',
    subtitle: 'Any format. Zero friction.',
    bg: '#FFED66',
    accent: '#FF5E5B',
    icon: Upload,
    description: 'Upload a CSV, Excel sheet, or even a screenshot of a table. Describe your dataset in plain text and we generate synthetic data instantly. Our Gemini Vision engine reads the pixels—you just drag and drop.',
    bullets: ['CSV & Excel in one click', 'Image → Table via AI Vision', 'Describe it → We generate it'],
    tag: 'INTAKE',
  },
  {
    number: '02',
    title: 'AI Runs the Health Check',
    subtitle: 'Know your data before you trust it.',
    bg: '#00CECB',
    accent: '#000000',
    icon: Stethoscope,
    description: 'DataMind instantly scores your dataset 0–100 for quality. Missing values, outliers, column types—everything is diagnosed. If your ML goal is ambiguous, the AI stops and asks exactly 3 clarifying questions.',
    bullets: ['0–100 Health Score', 'Auto-detects 5+ issue types', 'Ambiguity Resolver AI'],
    tag: 'HEALTH',
  },
  {
    number: '03',
    title: 'AI Feature Extraction',
    subtitle: 'De-noise your dataset with AI Auditor.',
    bg: '#80E080',
    accent: '#FF5E5B',
    icon: Brain,
    description: 'Our intelligent AI Column Auditor scans dataset features to flag row identifiers (IDs, keys), zero-variance columns, or redundant elements. It deselects high-noise items automatically, letting you toggle them manually to keep training fast and pristine.',
    bullets: ['Automated Noise Audit', 'Pre-configured Drop Selection', 'Pruned CSV Dataset Pipeline'],
    tag: 'EXTRACTION',
  },
  {
    number: '04',
    title: 'Models Fight Each Other',
    subtitle: 'May the best algorithm win.',
    bg: '#FF5E5B',
    accent: '#FFED66',
    icon: Trophy,
    description: 'Powered by Pyodide WebAssembly, DataMind runs a full ML tournament inside your browser—no server, no waiting. Logistic Regression vs. Random Forest vs. XGBoost. Watch the live leaderboard update in real time.',
    bullets: ['4–6 algorithms compete', 'Runs in your browser (WebAssembly)', 'Live tournament leaderboard'],
    tag: 'ARENA',
  },
  {
    number: '05',
    title: 'Local Deployment Hub',
    subtitle: 'Bring your pipeline to production.',
    bg: '#0f172a',
    accent: '#FFED66',
    icon: Sparkles,
    description: 'Download the refined dataset as CSV, pip dependencies via requirements.txt, and a fully functional FastAPI local production server. Execute setup.bat locally to automatically build virtual environments and launch uvicorn instantly!',
    bullets: ['FastAPI Production Predict Server', 'Auto-build Setup Batch Scripts', 'Executive Reports & Flashcards'],
    tag: 'DEPLOYMENT',
  },
];

// ─── FEATURES GRID ───────────────────────────────────────────────────────────
const features = [
  { icon: Database, title: 'Universal Intake', color: '#FFED66', description: 'Upload any tabular data in standard formats like CSV, Excel spreadsheets, or JSON arrays with zero friction.' },
  { icon: Eye, title: 'Vision Analytics', color: '#00CECB', description: 'Take a screenshot of a table or chart, and our Gemini Vision model automatically digitizes the pixel data into a structured data frame.' },
  { icon: Bot, title: 'Synthetic Data Gen', color: '#FF5E5B', description: 'No data? No problem. Describe your business scenario or model goals in plain English, and our AI constructs a high-fidelity synthetic training set.' },
  { icon: LineChart, title: 'Health Scoring', color: '#FFED66', description: 'Receive an instantaneous quality audit score from 0 to 100 diagnosing missing columns, duplicates, datatype mismatches, and structural flaws.' },
  { icon: MessageSquare, title: 'NL Problem Setup', color: '#00CECB', description: 'Set up complex modeling objectives by simply chatting with our natural language target selector and objective compiler.' },
  { icon: Shield, title: 'Ambiguity Resolver', color: '#FF5E5B', description: 'When data goals are unclear, our resolver stops and interviews you with exactly 3 clarifying questions to configure target features correctly.' },
  { icon: Zap, title: 'Auto Tournament', color: '#FFED66', description: 'Watch a high-speed sequential ML championship compiled in your browser using WASM. Watch models like Random Forest and XGBoost compete.' },
  { icon: Layers, title: 'Live Leaderboard', color: '#00CECB', description: 'Real-time updates of accuracy, log-loss, runtime duration, and ROC-AUC metrics as Pyodide trains models on the fly in your browser sandbox.' },
  { icon: Sparkles, title: 'Upset Alert', color: '#FF5E5B', description: 'Intelligent variance analyzer that flags when a simpler baseline model out-performs more complex ensemble algorithms.' },
  { icon: Brain, title: 'Persona Engine', color: '#FFED66', description: 'Tailor the entire application\'s terminology, reports, and code comments to match your expertise level, from Student to PhD Researcher.' },
  { icon: Code, title: 'Domain Adaptation', color: '#00CECB', description: 'Context-aware optimization that configures preprocessing encoders and parameters depending on your data\'s business domain.' },
  { icon: LineChart, title: 'What-If Simulator', color: '#FF5E5B', description: 'An interactive dashboard playground letting you tweak feature inputs manually and watch predicted outcomes update instantly in real time.' },
  { icon: Sparkles, title: 'Feature Storyteller', color: '#FFED66', description: 'Translates abstract ML parameters, coefficients, and Shapley values into clear, plain English narratives to explain feature importance.' },
  { icon: CheckCircle, title: 'Failure Doctor', color: '#00CECB', description: 'Automatic diagnostics panel that points out potential data leakage, severe class imbalances, and over-fitting hazards.' },
  { icon: Database, title: 'Session Memory', color: '#FF5E5B', description: 'Local state sync that persists your uploaded datasets, pipeline stages, and trained models so you never lose progress.' },
  { icon: MessageSquare, title: 'Analysis Chat', color: '#FFED66', description: 'Interact with an on-demand AI co-pilot chat module to ask questions about your model, training runs, or dataset profiles.' },
  { icon: FileText, title: 'PDF Reports', color: '#00CECB', description: 'Download clean, comprehensive, offline PDF executive summaries containing key metrics, charts, and strategic AI recommendations.' },
  { icon: Code, title: 'Code Export ×3', color: '#FF5E5B', description: 'Generate pristine production-ready Python pipelines in three different styles: Clean, Tutorial-rich, or Production-engineered.' },
  { icon: MapIcon, title: 'Learning Roadmap', color: '#FFED66', description: 'A tailored, weekly curriculum designed to build your skills based on your selected domain, model results, and expertise level.' },
  { icon: BookOpen, title: 'Concept Flashcards', color: '#00CECB', description: 'Test your machine learning knowledge with interactive, AI-generated flashcards based on the winning algorithm\'s mathematical foundations.' },
];

// ─── STACKING STEPS ──────────────────────────────────────────────────────────
// ONE tall container. Each card sticky top:0, naturally offset by i*100vh.
// At scroll i*100vh, card i reaches top and sticks — permanently covering previous cards.
function StackingSteps({ onStepActive }: { onStepActive: (index: number) => void }) {
  const [selectedFeature, setSelectedFeature] = useState<any>(null);
  return (
    <div style={{ height: `${(steps.length * 150) + 150}vh` }}>
      {steps.map((step, i) => {
        const Icon = step.icon;
        const isDark = step.bg === '#0f172a';
        const isRed  = step.bg === '#FF5E5B';
        const textColor     = isDark ? '#FFFFFF' : '#000000';
        const subtitleColor = isDark ? '#FFED66' : isRed ? '#FFED66' : '#FF5E5B';
        const accentTextColor = (step.accent === '#0f172a' || step.accent === '#000000') ? '#FFFFFF' : '#000000';
        const isEven = i % 2 === 0;

        return (
          <motion.div
            key={i}
            id={`step-card-${i + 1}`}
            onViewportEnter={() => onStepActive(i + 1)}
            viewport={{ margin: "-45% 0px -45% 0px" }} // Trigger when center of card is in center of viewport
            style={{
              position: 'sticky',
              top: '80px', 
              height: 'calc(100vh - 80px)',
              backgroundColor: step.bg,
              zIndex: i + 2,
              boxShadow: i > 0 ? '0 -24px 80px rgba(0,0,0,0.45)' : 'none',
              overflow: 'clip',
              display: 'flex',
              alignItems: 'center',
              borderBottom: '4px solid #000',
              marginTop: i === 0 ? 0 : '50vh',
            }}
          >
            {/* Ghost number (Animated) */}
            <motion.div
              initial={{ opacity: 0, x: isEven ? 100 : -100 }}
              whileInView={{ opacity: 0.07, x: 0 }}
              viewport={{ once: false, margin: "-10%" }}
              className="absolute select-none pointer-events-none font-black leading-none right-0 bottom-0 translate-x-1/4 translate-y-1/4"
              style={{ color: step.accent, fontSize: '35vw' }}
            >
              {step.number}
            </motion.div>

            <div className="max-w-7xl mx-auto px-6 w-full grid grid-cols-1 lg:grid-cols-2 gap-12 items-center relative z-10">

              {/* TEXT SIDE (Animated) */}
              <motion.div 
                initial={{ opacity: 0, x: isEven ? -50 : 50 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: false, margin: "-20%" }}
                transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
                className={isEven ? 'order-1' : 'order-1 lg:order-2'}
              >
                <motion.div
                  initial={{ scale: 0.8, rotate: -5 }}
                  whileInView={{ scale: 1, rotate: 0 }}
                  transition={{ type: "spring", damping: 12 }}
                  className="inline-block px-5 py-2 font-black text-sm tracking-[0.25em] mb-6 border-4 border-black"
                  style={{ backgroundColor: step.accent, color: accentTextColor, boxShadow: '4px 4px 0 #000' }}
                >
                  STEP {step.tag}
                </motion.div>

                <h2
                  className="font-black leading-none uppercase tracking-tighter mb-4"
                  style={{ color: textColor, fontSize: 'clamp(2.5rem, 6vw, 5rem)' }}
                >
                  {step.title}
                </h2>

                <p className="text-xl font-black uppercase italic mb-6" style={{ color: subtitleColor }}>
                  {step.subtitle}
                </p>

                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.2 }}
                  className="text-lg font-bold leading-snug mb-8 p-5 border-4 border-black bg-white"
                  style={{ color: '#000', boxShadow: '8px 8px 0 #000' }}
                >
                  {step.description}
                </motion.div>

                <ul className="space-y-3">
                  {step.bullets.map((b, bi) => (
                    <motion.li 
                      key={bi}
                      initial={{ opacity: 0, x: -20 }}
                      whileInView={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.3 + bi * 0.1 }}
                      className="flex items-center gap-4 text-lg font-black uppercase" 
                      style={{ color: textColor }}
                    >
                      <span
                        className="w-9 h-9 shrink-0 flex items-center justify-center border-4 border-black font-black"
                        style={{ backgroundColor: step.accent, color: accentTextColor, boxShadow: '3px 3px 0 #000' }}
                      >✓</span>
                      {b}
                    </motion.li>
                  ))}
                </ul>
              </motion.div>

              {/* ICON SIDE (Animated) */}
              <motion.div 
                initial={{ opacity: 0, scale: 0.5, rotate: isEven ? -20 : 20 }}
                whileInView={{ opacity: 1, scale: 1, rotate: isEven ? 6 : -6 }}
                viewport={{ once: false, margin: "-20%" }}
                transition={{ type: "spring", bounce: 0.4, duration: 1 }}
                className={`flex items-center justify-center ${isEven ? 'order-2' : 'order-2 lg:order-1'}`}
              >
                <div
                  className="relative border-[10px] border-black bg-white flex items-center justify-center"
                  style={{
                    width: 'clamp(200px, 28vw, 360px)',
                    height: 'clamp(200px, 28vw, 360px)',
                    boxShadow: '16px 16px 0 0 #000',
                  }}
                >
                  <div
                    className="absolute inset-0"
                    style={{
                      backgroundImage: 'radial-gradient(rgba(0,0,0,0.12) 2px, transparent 2px)',
                      backgroundSize: '18px 18px',
                      backgroundColor: step.accent,
                      opacity: 0.3,
                    }}
                  />
                  <Icon strokeWidth={1.8} className="relative z-10" style={{ color: '#000', width: '55%', height: '55%' }} />
                  
                  {/* Decorative corner accents */}
                  <div className="absolute -top-4 -left-4 w-8 h-8 bg-black" />
                  <div className="absolute -bottom-4 -right-4 w-8 h-8 bg-black" />
                </div>

                {/* Floating decorative shapes */}
                <motion.div
                  animate={{ y: [0, -20, 0], rotate: [0, 10, 0] }}
                  transition={{ repeat: Infinity, duration: 4, ease: "easeInOut" }}
                  className="absolute -top-12 -right-12 w-24 h-24 border-4 border-black opacity-20 hidden lg:block"
                  style={{ backgroundColor: step.accent }}
                />
                <motion.div
                  animate={{ y: [0, 20, 0], rotate: [0, -10, 0] }}
                  transition={{ repeat: Infinity, duration: 5, ease: "easeInOut", delay: 1 }}
                  className="absolute -bottom-12 -left-12 w-32 h-32 rounded-full border-4 border-black opacity-20 hidden lg:block"
                  style={{ backgroundColor: step.accent }}
                />
              </motion.div>
            </div>
          </motion.div>
        );
      })}

      {/* ── FINAL STACK: FEATURES GRID ── */}
      <motion.section 
        id="features" 
        onViewportEnter={() => onStepActive(6)}
        className="sticky bg-white border-b-4 border-black py-24 px-6" 
        style={{ 
          top: 0, 
          zIndex: 110, 
          marginTop: '50vh', 
          minHeight: '100vh',
          boxShadow: '0 -24px 80px rgba(0,0,0,0.45)' 
        }}
      >
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-16">
            <motion.div
              initial={{ opacity: 0, rotate: -3 }}
              whileInView={{ opacity: 1, rotate: -1 }}
              viewport={{ once: true }}
              className="inline-block bg-secondary text-black px-8 py-4 border-4 border-black font-black text-3xl md:text-5xl uppercase mb-4"
              style={{ boxShadow: '8px 8px 0 #000' }}
            >
              Platform Capabilities &amp; Architecture
            </motion.div>
            <p className="text-xl font-bold mt-4" style={{ color: '#000' }}>Powered by Gemini Flash &amp; Pyodide WebAssembly. Click any capability to view details.</p>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-4">
            {features.map((f, i) => {
              const Icon = f.icon;
              return (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, scale: 0.5, y: 30 }}
                  whileInView={{ opacity: 1, scale: 1, y: 0 }}
                  viewport={{ once: true, margin: '-40px' }}
                  onClick={() => setSelectedFeature(f)}
                  transition={{ 
                    delay: (i % 5) * 0.08,
                    type: "spring",
                    stiffness: 260,
                    damping: 20
                  }}
                  whileHover={{ 
                    y: -10, 
                    rotate: (i % 2 === 0 ? 2 : -2),
                    scale: 1.05,
                    boxShadow: '12px 12px 0 0 #000'
                  }}
                  className="p-5 border-4 border-black flex flex-col items-center text-center gap-3 cursor-pointer bg-white transition-shadow"
                  style={{ color: '#000', boxShadow: '4px 4px 0 0 #000' }}
                >
                  <div className="w-14 h-14 flex items-center justify-center border-4 border-black mb-1" style={{ backgroundColor: f.color }}>
                    <Icon className="w-7 h-7 text-black" strokeWidth={2.5} />
                  </div>
                  <span className="font-black text-xs uppercase tracking-tight leading-tight">{f.title}</span>
                </motion.div>
              );
            })}
          </div>
        </div>
      </motion.section>

      {/* Feature Detail Modal */}
      {selectedFeature && (
        <div className="fixed inset-0 z-[9999] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <motion.div 
            initial={{ scale: 0.9, y: 20, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            className="bg-white border-4 border-black p-8 max-w-md w-full relative brutal-shadow text-black"
            style={{ boxShadow: '12px 12px 0 0 #000' }}
          >
            {/* Close Button */}
            <button 
              onClick={() => setSelectedFeature(null)}
              className="absolute -top-4 -right-4 w-10 h-10 bg-red-500 text-white font-black text-xl border-4 border-black shadow-[3px_3px_0_0_#000] hover:-translate-y-0.5 hover:shadow-[5px_5px_0_0_#000] active:translate-y-0 transition-all flex items-center justify-center cursor-pointer"
            >
              ×
            </button>

            {/* Feature Header */}
            <div className="flex items-center gap-4 mb-6 pb-4 border-b-4 border-black">
              <div 
                className="w-16 h-16 flex items-center justify-center border-4 border-black shadow-[3px_3px_0_0_#000]"
                style={{ backgroundColor: selectedFeature.color }}
              >
                <selectedFeature.icon className="w-8 h-8 text-black" strokeWidth={2.5} />
              </div>
              <div className="text-left">
                <span className="text-[10px] font-black uppercase text-accent tracking-widest bg-black px-2 py-0.5 text-white">Engine Feature</span>
                <h3 className="text-xl font-black uppercase tracking-tight text-black mt-1">
                  {selectedFeature.title}
                </h3>
              </div>
            </div>

            {/* Feature Description */}
            <p className="text-base font-bold leading-relaxed text-gray-800 mb-8 border-4 border-black p-4 bg-gray-50 shadow-[4px_4px_0_0_#000] text-left">
              {selectedFeature.description}
            </p>

            {/* Modal Actions */}
            <button 
              onClick={() => setSelectedFeature(null)}
              className="w-full bg-accent text-black font-black uppercase py-4 border-4 border-black shadow-[4px_4px_0_0_#000] hover:-translate-y-0.5 hover:shadow-[6px_6px_0_0_#000] active:translate-y-0 transition-all text-sm tracking-widest cursor-pointer"
            >
              GOT IT! CLOSE →
            </button>
          </motion.div>
        </div>
      )}
    </div>
  );
}



// ─── MAIN PAGE ────────────────────────────────────────────────────────────────
export default function LandingPage() {
  const [activeStep, setActiveStep] = useState(0);
  const heroRef = useRef(null);
  const { scrollYProgress } = useScroll({ target: heroRef, offset: ['start start', 'end start'] });

  React.useEffect(() => {
    const handleScroll = () => {
      const stepElements = [1, 2, 3, 4, 5].map(idx => document.getElementById(`step-card-${idx}`));
      const featuresElement = document.getElementById("features");
      
      if (featuresElement) {
        const rect = featuresElement.getBoundingClientRect();
        if (rect.top <= 95) {
          setActiveStep(6);
          return;
        }
      }
      
      for (let i = 5; i >= 1; i--) {
        const el = stepElements[i - 1];
        if (el) {
          const rect = el.getBoundingClientRect();
          if (rect.top <= 95) {
            setActiveStep(i);
            return;
          }
        }
      }
      
      setActiveStep(0);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    // Run initial check
    setTimeout(handleScroll, 100);
    
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const yHero = useTransform(scrollYProgress, [0, 1], [0, 200]);
  const yBox1 = useTransform(scrollYProgress, [0, 1], [0, -300]);
  const yBox2 = useTransform(scrollYProgress, [0, 1], [0, 180]);
  const yBox3 = useTransform(scrollYProgress, [0, 1], [0, -150]);
  const opacityHero = useTransform(scrollYProgress, [0, 0.6], [1, 0]);

  return (
    <div className="font-sans" style={{ overflowX: 'clip' }}>
      {/* ── NAV ──────────────────────────────────────────────────────────── */}
      <nav className="fixed top-0 left-0 right-0 z-50 bg-white border-b-4 border-black px-6 py-3 flex justify-between items-center">
        <div className="text-xl font-black uppercase tracking-tighter flex items-center gap-2" style={{ color: '#000' }}>
          🧠 DataMind AI
          <span className="hidden md:inline-block text-xs bg-primary border-2 border-black px-2 py-1 ml-2 font-black" style={{ color: '#000' }}>BETA</span>
        </div>
        <div className="flex items-center gap-4">
          <a href="#how-it-works" className="hidden md:block font-black uppercase text-sm transition-colors" style={{ color: '#000' }}>How It Works</a>
          <a href="#features" className="hidden md:block font-black uppercase text-sm transition-colors" style={{ color: '#000' }}>Features</a>
          <Link href="/app" className="bg-primary text-black px-6 py-3 border-4 border-black font-black uppercase text-sm hover:-translate-y-1 transition-transform shadow-[4px_4px_0_0_#000]">
            Launch App →
          </Link>
        </div>
      </nav>

      {/* ── HERO ─────────────────────────────────────────────────────────── */}
      <section
        ref={heroRef}
        className="min-h-screen flex flex-col items-center justify-center relative border-b-4 border-black pt-16"
        style={{ backgroundColor: '#fdfbf7', overflow: 'clip' }}
      >
        {/* Parallax shapes */}
        <motion.div style={{ y: yBox1 }} className="absolute top-24 left-8 w-28 h-28 bg-primary border-4 border-black rotate-12 shadow-[6px_6px_0_0_#000]" />
        <motion.div style={{ y: yBox2 }} className="absolute top-1/3 right-12 w-40 h-40 bg-secondary border-4 border-black -rotate-12" />
        <motion.div style={{ y: yBox3 }} className="absolute bottom-32 left-1/4 w-20 h-20 bg-accent border-4 border-black rotate-45" />
        <motion.div style={{ y: yBox1 }} className="absolute bottom-24 right-1/4 w-32 h-12 bg-primary border-4 border-black -rotate-6" />

        <motion.div
          style={{ y: yHero, opacity: opacityHero }}
          className="relative z-10 text-center px-6 max-w-6xl mx-auto"
        >
          {/* Badge */}
          <motion.div
            initial={{ scale: 0, rotate: -10 }}
            animate={{ scale: 1, rotate: -2 }}
            transition={{ type: 'spring', bounce: 0.5, delay: 0.2 }}
            className="inline-flex items-center gap-2 bg-accent text-black px-5 py-2 border-4 border-black font-black uppercase text-sm mb-4"
            style={{ boxShadow: '4px 4px 0 #000' }}
          >
            <Sparkles className="w-4 h-4" /> The Intelligent Data Science OS
          </motion.div>

          {/* Headline */}
          <motion.h1
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.3 }}
            className="font-black uppercase tracking-tighter leading-none mb-4"
            style={{ color: '#000', fontSize: 'clamp(3.5rem, 10vw, 8rem)' }}
          >
            Your data
            <br />
            <span className="bg-primary text-black px-4 inline-block -rotate-1 mt-2" style={{ boxShadow: '8px 8px 0 #000' }}>
              has a story.
            </span>
            <br />
            <span style={{ color: '#FF5E5B', WebkitTextStroke: '3px #000' }}>We tell it.</span>
          </motion.h1>

          {/* Subtext */}
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.6 }}
            className="text-2xl font-bold max-w-3xl mx-auto bg-white border-4 border-black p-6 text-left mb-8"
            style={{ boxShadow: '8px 8px 0 #000', color: '#000' }}
          >
            Upload data → AI cleans it → Models battle → You get insights.<br />
            <span style={{ color: '#FF5E5B' }}>No code. No PhD. No server.</span> Just answers.
          </motion.p>

          {/* CTA buttons */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.8 }}
            className="flex flex-col sm:flex-row gap-4 justify-center mb-8"
          >
            <Link href="/app" className="inline-flex items-center gap-3 bg-primary text-black px-10 py-5 text-xl border-4 border-black font-black uppercase hover:-translate-y-1 transition-transform" style={{ boxShadow: '6px 6px 0 #000' }}>
              <Zap className="w-6 h-6" /> Launch DataMind AI
            </Link>
            <a href="#how-it-works" className="inline-flex items-center gap-3 bg-white text-black px-10 py-5 text-xl border-4 border-black font-black uppercase hover:-translate-y-1 transition-transform" style={{ boxShadow: '6px 6px 0 #000' }}>
              See How It Works <ChevronDown className="w-6 h-6" />
            </a>
          </motion.div>

          {/* Scroll hint (Inline) */}
          <motion.div
            animate={{ y: [0, 8, 0] }}
            transition={{ repeat: Infinity, duration: 1.5 }}
            className="font-black text-sm uppercase tracking-widest flex flex-col items-center gap-2"
            style={{ color: '#000' }}
          >
            <span>Scroll to explore</span>
            <ChevronDown className="w-6 h-6" />
          </motion.div>
        </motion.div>
      </section>

      {/* ── STEPS ZONE WITH STICKY NAV ── */}
      <div className="relative">
        {/* "HOW IT WORKS" DIVIDER becomes sticky navbar */}
        <div 
          id="how-it-works" 
          className="sticky top-0 z-[100] bg-black text-white h-[85px] px-6 flex items-center justify-between border-b-4 border-black gap-4 shadow-[0_4px_30px_rgba(0,0,0,0.4)]"
        >
          <div className="flex items-center gap-6">
            <h2 className="text-2xl md:text-3xl font-black uppercase tracking-tighter text-primary">
              How It Works
            </h2>
            <div className="hidden lg:flex items-center gap-3 relative">
              {['01', '02', '03', '04', '05'].map((n, i) => {
                const isActive = activeStep === (i + 1);
                return (
                  <motion.button 
                    key={n}
                    onClick={() => {
                      const el = document.getElementById(`step-card-${i + 1}`);
                      if (el) {
                        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                      }
                    }}
                    whileHover={{ scale: 1.25, rotate: i % 2 === 0 ? 5 : -5 }}
                    animate={{ 
                      scale: isActive ? 1.2 : 1,
                      backgroundColor: isActive ? '#FFED66' : 'rgba(255,255,255,0.1)',
                      color: isActive ? '#000' : '#fff',
                      borderColor: isActive ? '#FFED66' : '#fff',
                      boxShadow: isActive ? '3px 3px 0 #FF5E5B' : '0px 0px 0 transparent'
                    }}
                    className="w-10 h-10 border-2 flex items-center justify-center font-black text-sm transition-all cursor-pointer brutal-shadow"
                  >
                    {n}
                  </motion.button>
                );
              })}
            </div>
          </div>
          
          {/* Dynamic Active Step Indicator Text Ticker */}
          <div className="hidden md:flex flex-col items-center justify-center overflow-hidden h-[50px] flex-1 px-4 max-w-sm">
            <motion.div
              key={activeStep}
              initial={{ y: 25, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -25, opacity: 0 }}
              transition={{ type: "spring", stiffness: 300, damping: 20 }}
              className="text-center"
            >
              <span className="text-xs font-black uppercase tracking-widest text-accent">Active Stage</span>
              <h4 className="text-sm font-black uppercase tracking-tight text-white mt-0.5">
                {activeStep === 1 && "📥 Data Intake Matrix"}
                {activeStep === 2 && "🩺 Quality Audit & Health"}
                {activeStep === 3 && "🧬 Intelligent Column Audit"}
                {activeStep === 4 && "⚔️ Scikit ML Tournament"}
                {activeStep === 5 && "⚡ FastAPI production app"}
                {activeStep === 6 && "🚀 Core Intelligence Deck"}
                {!activeStep && "⚙️ Core AutoML Pipeline"}
              </h4>
            </motion.div>
          </div>

          <Link href="/app" className="bg-primary text-black px-5 py-3 border-4 border-black font-black uppercase text-xs hover:-translate-y-1 hover:shadow-[4px_4px_0_0_#fff] active:translate-y-0 transition-all shadow-[2px_2px_0_0_#fff]">
            Launch App →
          </Link>
        </div>

        {/* ── STACKING STEPS ── */}
        <StackingSteps onStepActive={setActiveStep} />
      </div>



      {/* ── TECH STACK BANNER ── */}
      <section className="bg-accent border-b-4 border-black py-16 px-6 relative z-[110]">
        <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-8 text-center">
          {[
            { label: 'AI Engine', value: 'Gemini Flash', icon: Brain },
            { label: 'ML Runtime', value: 'Pyodide (WASM)', icon: Zap },
            { label: 'Models / Session', value: '4–6 Algorithms', icon: Trophy },
          ].map((stat, i) => {
            const Icon = stat.icon;
            return (
              <motion.div
                key={i}
                initial={{ opacity: 0, scale: 0.8 }}
                whileInView={{ opacity: 1, scale: 1 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.15 }}
                className="bg-white border-4 border-black p-8"
                style={{ boxShadow: '6px 6px 0 #000' }}
              >
                <Icon className="w-12 h-12 mx-auto mb-4 text-black" strokeWidth={2} />
                <div className="text-sm font-black uppercase tracking-widest text-gray-600 mb-2">{stat.label}</div>
                <div className="text-3xl font-black text-black">{stat.value}</div>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* ── FINAL CTA ── */}
      <section className="bg-black py-32 px-6 text-center relative overflow-hidden z-[120]">
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ repeat: Infinity, duration: 20, ease: 'linear' }}
          className="absolute top-8 left-8 w-24 h-24 border-8 border-primary opacity-30"
        />
        <motion.div
          animate={{ rotate: -360 }}
          transition={{ repeat: Infinity, duration: 15, ease: 'linear' }}
          className="absolute bottom-8 right-8 w-32 h-32 border-8 border-secondary opacity-30"
        />

        <motion.div
          initial={{ opacity: 0, y: 40 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="relative z-10"
        >
          <h2 className="text-5xl md:text-8xl font-black uppercase text-white leading-none mb-4">
            Stop guessing.
          </h2>
          <h2 className="text-5xl md:text-8xl font-black uppercase leading-none mb-12">
            <span className="bg-primary text-black px-4" style={{ boxShadow: '8px 8px 0 #FFED66' }}>Start knowing.</span>
          </h2>
          <p className="text-2xl text-accent font-bold mb-12 max-w-2xl mx-auto">
            Your next ML insight is one upload away. No setup, no credit card, no PhD required.
          </p>
          <Link
            href="/app"
            className="inline-flex items-center gap-4 bg-primary text-black px-12 py-6 text-2xl border-4 border-white font-black uppercase hover:-translate-y-2 transition-transform"
            style={{ boxShadow: '8px 8px 0 #FFED66' }}
          >
            <Zap className="w-8 h-8" />
            Launch DataMind AI — It&apos;s Free
            <ArrowRight className="w-8 h-8" />
          </Link>
        </motion.div>
      </section>

      {/* ── FOOTER ───────────────────────────────────────────────────────── */}
      <footer className="bg-white border-t-4 border-black py-8 px-6 flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="font-black text-xl uppercase">🧠 DataMind AI</div>
        <div className="font-bold text-sm text-gray-600 uppercase tracking-widest">Built for Hackathons · Powered by Gemini · Runs in Your Browser</div>
        <Link href="/app" className="bg-secondary text-black px-6 py-3 border-4 border-black font-black uppercase text-sm hover:-translate-y-1 transition-transform" style={{ boxShadow: '4px 4px 0 #000' }}>
          Open App →
        </Link>
      </footer>
    </div>
  );
}
