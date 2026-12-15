"use client"

import { Trash } from "lucide-react"

export function ResetChat() {
    return (
        <button
            className="w-10 h-10 rounded-xl flex items-center justify-center transition-colors relative overflow-hidden bg-white border border-slate-200 text-slate-600 hover:bg-slate-100"
            aria-label="Reset chat"
            onClick={() => fetch("http://localhost:8000/reset")}
        >
            <div className="relative z-10">
                <Trash className="h-5 w-5 text-slate-600" />
            </div>
    </button>
    )
}

