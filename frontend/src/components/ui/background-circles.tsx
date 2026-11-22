"use client";

import { motion } from "framer-motion";
import clsx from "clsx";
import { useState, useEffect } from "react";

interface BackgroundCirclesProps {
    title?: string;
    description?: string;
    className?: string;
    variant?: keyof typeof COLOR_VARIANTS;
    audioLevel?: number;
    isActive?: boolean;
}

const COLOR_VARIANTS = {
    primary: {
        border: [
            "border-orange-500/45",
            "border-amber-400/40",
            "border-slate-400/30",
        ],
        gradient: "from-orange-500/25",
    },
    secondary: {
        border: [
            "border-amber-500/45",
            "border-orange-400/40",
            "border-slate-400/30",
        ],
        gradient: "from-amber-500/25",
    },
    tertiary: {
        border: [
            "border-orange-500/50",
            "border-amber-400/40",
            "border-slate-400/30",
        ],
        gradient: "from-orange-500/30",
    },
    quaternary: {
        border: [
            "border-rose-400/40",
            "border-orange-300/40",
            "border-slate-400/30",
        ],
        gradient: "from-rose-400/25",
    },
    quinary: {
        border: [
            "border-orange-600/40",
            "border-rose-400/30",
            "border-slate-400/30",
        ],
        gradient: "from-orange-500/25",
    }, // red
    senary: {
        border: [
            "border-amber-500/40",
            "border-orange-300/35",
            "border-slate-400/30",
        ],
        gradient: "from-amber-400/25",
    }, // blue
    septenary: {
        border: [
            "border-slate-400/40",
            "border-orange-300/35",
            "border-slate-300/30",
        ],
        gradient: "from-slate-400/20",
    },
    octonary: {
        border: [
            "border-orange-500/45",
            "border-amber-400/40",
            "border-slate-400/30",
        ],
        gradient: "from-orange-500/25",
    },
} as const;

const AnimatedGrid = () => (
    <motion.div
        className="absolute inset-0 [mask-image:radial-gradient(ellipse_at_center,transparent_30%,black)]"
        animate={{
            backgroundPosition: ["0% 0%", "100% 100%"],
        }}
        transition={{
            duration: 40,
            repeat: Number.POSITIVE_INFINITY,
            ease: "linear",
        }}
    >
        <div
            className="h-full w-full opacity-80"
            style={{
                backgroundImage: "radial-gradient(rgb(148 163 184 / 42%) 1.25px, transparent 1.25px)",
                backgroundSize: "22px 22px",
            }}
        />
    </motion.div>
);

export function BackgroundCircles({
    title = "",
    description = "",
    className,
    variant = "octonary",
    audioLevel = 0,
    isActive = false,
}: BackgroundCirclesProps) {
    const variantStyles = COLOR_VARIANTS[variant];
    const [animationParams, setAnimationParams] = useState({
        scale: 1,
        duration: 5,
        intensity: 0
    });
    const [isLoaded, setIsLoaded] = useState(false);
    
    // Initial page load animation
    useEffect(() => {
        // Small delay to ensure the black screen is visible first
        const timer = setTimeout(() => {
            setIsLoaded(true);
        }, 300);
        
        return () => clearTimeout(timer);
    }, []);
    
    // Update animation based on audio level
    useEffect(() => {
        let timer: NodeJS.Timeout | null = null;
        
        if (isActive && audioLevel > 0) {
            // Simple enhancement of audio level for more dramatic effect
            const enhancedLevel = Math.min(1, audioLevel * 1.5);
            
            // Only update if there's a significant change to avoid constant re-renders
            if (Math.abs(enhancedLevel - animationParams.intensity) > 0.05) {
                setAnimationParams({
                    scale: 1 + enhancedLevel * 0.3,
                    duration: Math.max(2, 5 - enhancedLevel * 3),
                    intensity: enhancedLevel
                });
            }
        } else if (animationParams.intensity > 0) {
            // Only reset if we need to (prevents unnecessary updates)
            timer = setTimeout(() => {
                setAnimationParams(prev => {
                    // Only update if we're still above 0 intensity to prevent unnecessary renders
                    if (prev.intensity > 0) {
                        return {
                            scale: 1,
                            duration: 5,
                            intensity: 0
                        };
                    }
                    return prev;
                });
            }, 300);
        }
        
        return () => {
            if (timer) clearTimeout(timer);
        };
    }, [audioLevel, isActive]);  // Remove animationParams.intensity from dependencies
    
    return (
        <>
            {/* Initial black overlay that fades out */}
            <motion.div 
                className="fixed inset-0 bg-[#F5F6F8] z-50"
                initial={{ opacity: 1 }}
                animate={{ opacity: isLoaded ? 0 : 1 }}
                transition={{ duration: 1.2, ease: "easeInOut" }}
                style={{ pointerEvents: isLoaded ? "none" : "auto" }}
            />
            
            <div
                className={clsx(
                    "relative flex h-screen w-full items-center justify-center overflow-hidden",
                    "bg-[#F5F6F8]",
                    className
                )}
            >
                <AnimatedGrid />
                <motion.div 
                    className="absolute h-[480px] w-[480px]"
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ 
                        opacity: isLoaded ? 1 : 0,
                        scale: isLoaded ? 1 : 0.9
                    }}
                    transition={{ 
                        duration: 1.5, 
                        delay: 0.3,
                        ease: "easeOut" 
                    }}
                >
                    {[0, 1, 2].map((i) => (
                        <motion.div
                            key={i}
                            className={clsx(
                                "absolute inset-0 rounded-full",
                                "border-2 bg-gradient-to-br to-transparent",
                                variantStyles.border[i],
                                variantStyles.gradient
                            )}
                            animate={{
                                rotate: 360,
                                scale: [
                                    1 + (i * 0.05), 
                                    (1 + (i * 0.05)) * (1 + (isActive ? animationParams.intensity * 0.2 : 0.02)),
                                    1 + (i * 0.05)
                                ],
                                opacity: [
                                    0.7 + (i * 0.1),
                                    0.8 + (i * 0.1) + (isActive ? animationParams.intensity * 0.2 : 0),
                                    0.7 + (i * 0.1)
                                ]
                            }}
                            transition={{
                                duration: isActive ? animationParams.duration : 8 + (i * 2),
                                repeat: Number.POSITIVE_INFINITY,
                                ease: "easeInOut",
                            }}
                        >
                            <div
                                className={clsx(
                                    "absolute inset-0 rounded-full",
                                    `bg-[radial-gradient(ellipse_at_center,${variantStyles.gradient.replace(
                                        "from-",
                                        ""
                                    )}/10%,transparent_70%)]`
                                )}
                            />
                        </motion.div>
                    ))}
                </motion.div>

                <div className="absolute inset-0 [mask-image:radial-gradient(90%_60%_at_50%_50%,#000_40%,transparent)]">
                    <motion.div 
                        className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,#FDBA74/25%,transparent_70%)] blur-[120px]"
                        initial={{ opacity: 0 }}
                        animate={{
                            opacity: isLoaded ? 0.7 : 0,
                            scale: [1, 1 + (isActive ? animationParams.intensity * 0.3 : 0.02), 1],
                        }}
                        transition={{
                            opacity: { duration: 1.8, delay: 0.5 },
                            scale: { 
                                duration: isActive ? 2 : 12,
                                repeat: Number.POSITIVE_INFINITY,
                                ease: "easeInOut",
                            }
                        }}
                    />
                    <motion.div 
                        className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,#FED7AA/30%,transparent)] blur-[80px]"
                        initial={{ opacity: 0 }}
                        animate={{
                            opacity: isLoaded ? 1 : 0,
                            scale: [1, 1 + (isActive ? animationParams.intensity * 0.4 : 0.03), 1]
                        }}
                        transition={{
                            opacity: { duration: 2, delay: 0.7 },
                            scale: { 
                                duration: isActive ? 1.5 : 15,
                                repeat: Number.POSITIVE_INFINITY,
                                ease: "easeInOut",
                            }
                        }}
                    />
                    
                    {/* Additional glow that appears only during high audio levels */}
                    {isActive && animationParams.intensity > 0.4 && (
                        <motion.div 
                            className={`absolute inset-0 bg-[radial-gradient(ellipse_at_center,${variantStyles.gradient.replace("from-", "")}/20%,transparent_70%)] blur-[60px]`}
                            initial={{ opacity: 0, scale: 0.8 }}
                            animate={{
                                opacity: [0, animationParams.intensity * 0.6, 0],
                                scale: [0.8, 1.1, 0.8],
                            }}
                            transition={{
                                duration: 0.8,
                                repeat: Number.POSITIVE_INFINITY,
                                ease: "easeInOut",
                            }}
                        />
                    )}
                </div>
            </div>
        </>
    );
}

export function DemoCircles() {
    const [currentVariant, setCurrentVariant] =
        useState<keyof typeof COLOR_VARIANTS>("octonary");

    const variants = Object.keys(
        COLOR_VARIANTS
    ) as (keyof typeof COLOR_VARIANTS)[];

    function getNextVariant() {
        const currentIndex = variants.indexOf(currentVariant);
        const nextVariant = variants[(currentIndex + 1) % variants.length];
        return nextVariant;
    }

    return (
        <>
            <BackgroundCircles variant={currentVariant} />
            <div className="absolute top-12 right-12">
                <button
                    type="button"
                    className="bg-orange-700 text-white px-4 py-2 rounded-full z-10 text-sm font-semibold shadow-sm"
                    onClick={() => {
                        setCurrentVariant(getNextVariant());
                    }}
                >
                    Change Variant
                </button>
            </div>
        </>
    );
}
