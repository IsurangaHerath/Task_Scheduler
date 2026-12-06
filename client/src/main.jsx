import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import { MotionConfig } from 'framer-motion'
import App from './App'
import { AuthProvider } from './context/AuthContext'
import { TaskProvider } from './context/TaskContext'
import { FocusProvider } from './context/FocusContext'
import { ThemeProvider } from './context/ThemeContext'
import './index.css'

ReactDOM.createRoot(document.getElementById('root')).render(
    <React.StrictMode>
        {/* Respect the OS "reduce motion" setting for all framer-motion animations */}
        <MotionConfig reducedMotion="user">
        <BrowserRouter>
            <ThemeProvider>
                <AuthProvider>
                    <TaskProvider>
                        <FocusProvider>
                        <App />
                        <Toaster
                            position="top-right"
                            toastOptions={{
                                duration: 4000,
                                style: {
                                    background: 'rgb(var(--surface))',
                                    color: 'rgb(var(--text))',
                                    border: '1px solid rgb(var(--border))',
                                    borderRadius: '12px',
                                    boxShadow: '0 4px 12px rgb(var(--shadow) / 0.15)'
                                },
                                success: {
                                    iconTheme: {
                                        primary: 'rgb(var(--success))',
                                        secondary: 'rgb(var(--surface))',
                                    },
                                },
                                error: {
                                    iconTheme: {
                                        primary: 'rgb(var(--danger))',
                                        secondary: 'rgb(var(--surface))',
                                    },
                                },
                            }}
                        />
                        </FocusProvider>
                    </TaskProvider>
                </AuthProvider>
            </ThemeProvider>
        </BrowserRouter>
        </MotionConfig>
    </React.StrictMode>,
)
