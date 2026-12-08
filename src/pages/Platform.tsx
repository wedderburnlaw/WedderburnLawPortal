import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { 
    ArrowLeft, ShoppingCart, MessageCircle, ArrowRight,
    Users, Calendar, QrCode, FileText, Package, CreditCard,
    Receipt, FileSpreadsheet, Gift, RefreshCw, Tag, Star,
    Radio, BookOpen, Mail, Smartphone, Share2, BarChart3,
    Clock, Truck, Monitor, Layers, CheckCircle2, Zap, Wifi,
    Lock, Key, Database, EyeOff, Send, Check, Contact, Video,
    Play, Sparkles, UserCheck, ShieldCheck
} from 'lucide-react';
import { collection, query, where, getDocs, orderBy, doc, getDoc } from 'firebase/firestore';
import { db } from '../utils/firebase';
import { siteConfig } from '../siteConfig';
import { openConnectModal } from '../components/ConnectModal';
import { openBookingModal } from '../components/BookingModal';
import { openRequestInvoiceModal } from '../components/RequestInvoiceModal';
import './Platform.css';

export function Platform() {
    const navigate = useNavigate();
    const [bcosModules, setBcosModules] = useState<any[]>([]);

    const activeModules = useMemo(() => {
        // 1. Filter enabled modules from siteConfig
        const enabled: any[] = ((siteConfig.systemModules || []) as any[]).filter((m: any) => {
            if ((siteConfig.enabledModules as any)?.[m.id] === false) return false;
            return true;
        });

        // 2. Merge any extra modules from Firestore bcos-master dynamically
        if (bcosModules && bcosModules.length > 0) {
            const existingIds = new Set(enabled.map((m: any) => (m.id || '').toLowerCase()));
            const existingNames = new Set(enabled.map((m: any) => (m.name || m.label || '').toLowerCase()));

            bcosModules.forEach(bm => {
                const id = (bm.id || '').toLowerCase();
                const name = (bm.name || bm.label || '').toLowerCase();
                if (!existingIds.has(id) && !existingNames.has(name)) {
                    enabled.push({
                        id: bm.id || bm.name || bm.label,
                        name: bm.name || bm.label,
                        label: bm.label || bm.name,
                        category: bm.category || 'Core Module',
                        desc: bm.desc || bm.description || 'Core Module',
                    });
                }
            });
        }

        return enabled;
    }, [bcosModules]);
    
    useEffect(() => {
        const fetchModules = async () => {
            try {
                const docRef = doc(db, 'pos_products', 'bcos-master');
                const snapshot = await getDoc(docRef);
                if (snapshot.exists()) {
                    const data = snapshot.data();
                    if (data.modules && Array.isArray(data.modules)) {
                        setBcosModules(data.modules);
                    }
                }
            } catch (err) {
                console.error("Failed to load modules:", err);
            }
        };
        fetchModules();
    }, []);

    const industries = [
        {
            title: '🛍 Retail',
            color: 'text-emerald-400',
            tags: 'Convenience Stores Point of Sale, Inventory, Barcode scanning, Employee time clock, Customer loyalty, Online ordering, Analytics Grocery Stores Inventory, Produce management, Online pickup, Delivery, Staff scheduling, Customer Database Clothing Stores Product catalog, Inventory, Online store, In-store Point of Sale, Customer accounts, Marketing campaigns Electronics & Pets & Liquor Warranty tracking, Repairs, Grooming appointments, Loyalty tracking, Age/Compliance tracking',
            content: (
                <div className="space-y-4 text-surface-300 text-sm">
                    <div>
                        <strong className="text-white block mb-1">Convenience Stores</strong>
                        Point of Sale, Inventory, Barcode scanning, Employee time clock, Customer loyalty, Online ordering, Analytics
                    </div>
                    <div>
                        <strong className="text-white block mb-1">Grocery Stores</strong>
                        Inventory, Produce management, Online pickup, Delivery, Staff scheduling, Customer Database
                    </div>
                    <div>
                        <strong className="text-white block mb-1">Clothing Stores</strong>
                        Product catalog, Inventory, Online store, In-store Point of Sale, Customer accounts, Marketing campaigns
                    </div>
                    <div>
                        <strong className="text-white block mb-1">Electronics & Pets & Liquor</strong>
                        Warranty tracking, Repairs, Grooming appointments, Loyalty tracking, Age/Compliance tracking
                    </div>
                </div>
            )
        },
        {
            title: '🍔 Food & Beverage',
            color: 'text-orange-400',
            tags: 'Restaurants Online ordering, Point of Sale, Kitchen tickets, Delivery, Driver management, Inventory, Reservations Coffee Shops & Bakeries Point of Sale, Loyalty, Online ordering, Custom cake orders, Pickup scheduling Food Trucks & Catering Mobile Point of Sale, QR ordering, Daily sales, Route announcements, Quotes, Event booking, Customer Customer Database',
            content: (
                <div className="space-y-4 text-surface-300 text-sm">
                    <div>
                        <strong className="text-white block mb-1">Restaurants</strong>
                        Online ordering, Point of Sale, Kitchen tickets, Delivery, Driver management, Inventory, Reservations
                    </div>
                    <div>
                        <strong className="text-white block mb-1">Coffee Shops & Bakeries</strong>
                        Point of Sale, Loyalty, Online ordering, Custom cake orders, Pickup scheduling
                    </div>
                    <div>
                        <strong className="text-white block mb-1">Food Trucks & Catering</strong>
                        Mobile Point of Sale, QR ordering, Daily sales, Route announcements, Quotes, Event booking, Customer Customer Database
                    </div>
                </div>
            )
        },
        {
            title: '💇 Beauty & Care',
            color: 'text-pink-400',
            tags: 'Barber Shops & Salons Booking, Customer Database, Customer history, Staff commissions, Stylist schedules, Memberships Tattoo Studios & Massage Deposits, Waivers, Artist schedules, Medical forms, Payments',
            content: (
                <div className="space-y-4 text-surface-300 text-sm">
                    <div>
                        <strong className="text-white block mb-1">Barber Shops & Salons</strong>
                        Booking, Customer Database, Customer history, Staff commissions, Stylist schedules, Memberships
                    </div>
                    <div>
                        <strong className="text-white block mb-1">Tattoo Studios & Massage</strong>
                        Deposits, Waivers, Artist schedules, Medical forms, Payments
                    </div>
                </div>
            )
        },
        {
            title: '🏥 Healthcare (Admin)',
            color: 'text-red-400',
            tags: 'Behavioral Health & Therapy Client management, Intake forms, Appointment scheduling, Secure messaging, Staff permissions, Billing integration Wellness Centers Memberships, Classes, Customer Database',
            content: (
                <div className="space-y-4 text-surface-300 text-sm">
                    <div>
                        <strong className="text-white block mb-1">Behavioral Health & Therapy</strong>
                        Client management, Intake forms, Appointment scheduling, Secure messaging, Staff permissions, Billing integration
                    </div>
                    <div>
                        <strong className="text-white block mb-1">Wellness Centers</strong>
                        Memberships, Classes, Customer Database
                    </div>
                </div>
            )
        },
        {
            title: '🚚 Transportation',
            color: 'text-blue-400',
            tags: 'Private & Owner-Operator Ride requests, Scheduling, Customer portal, Load management, Quotes, Invoicing, Maintenance reminders Couriers & Movers & Shuttles Dispatch, Driver tracking, Delivery confirmation, Estimates, Inventory of belongings, Route management',
            content: (
                <div className="space-y-4 text-surface-300 text-sm">
                    <div>
                        <strong className="text-white block mb-1">Private & Owner-Operator</strong>
                        Ride requests, Scheduling, Customer portal, Load management, Quotes, Invoicing, Maintenance reminders
                    </div>
                    <div>
                        <strong className="text-white block mb-1">Couriers & Movers & Shuttles</strong>
                        Dispatch, Driver tracking, Delivery confirmation, Estimates, Inventory of belongings, Route management
                    </div>
                </div>
            )
        },
        {
            title: '🏠 Home Services',
            color: 'text-yellow-400',
            tags: 'Electricians, Plumbers, HVAC Estimates, Scheduling, Customer history, Invoicing, Dispatch, Emergency requests, Maintenance reminders Cleaning & Landscaping Recurring appointments, Staff assignments, Customer portal, Seasonal scheduling, Equipment tracking',
            content: (
                <div className="space-y-4 text-surface-300 text-sm">
                    <div>
                        <strong className="text-white block mb-1">Electricians, Plumbers, HVAC</strong>
                        Estimates, Scheduling, Customer history, Invoicing, Dispatch, Emergency requests, Maintenance reminders
                    </div>
                    <div>
                        <strong className="text-white block mb-1">Cleaning & Landscaping</strong>
                        Recurring appointments, Staff assignments, Customer portal, Seasonal scheduling, Equipment tracking
                    </div>
                </div>
            )
        },
        {
            title: '🏗 Construction',
            color: 'text-stone-400',
            tags: 'Contractors & Trades Project management, Estimates, Change orders, Client portal, Inspections, Quotes, Photos, Project tracking',
            content: (
                <div className="space-y-4 text-surface-300 text-sm">
                    <div>
                        <strong className="text-white block mb-1">Contractors & Trades</strong>
                        Project management, Estimates, Change orders, Client portal, Inspections, Quotes, Photos, Project tracking
                    </div>
                </div>
            )
        },
        {
            title: '🚗 Automotive',
            color: 'text-zinc-400',
            tags: 'Auto Repair & Mechanics Repair orders, Vehicle history, Parts inventory, Dispatch, Quotes Car Wash & Towing Memberships, Point of Sale, Employee scheduling, Dispatch, GPS, Customer updates',
            content: (
                <div className="space-y-4 text-surface-300 text-sm">
                    <div>
                        <strong className="text-white block mb-1">Auto Repair & Mechanics</strong>
                        Repair orders, Vehicle history, Parts inventory, Dispatch, Quotes
                    </div>
                    <div>
                        <strong className="text-white block mb-1">Car Wash & Towing</strong>
                        Memberships, Point of Sale, Employee scheduling, Dispatch, GPS, Customer updates
                    </div>
                </div>
            )
        },
        {
            title: '🏢 Professional Services',
            color: 'text-indigo-400',
            tags: 'Lawyers & Accountants Intake, Scheduling, Document portal, Billing Real Estate & Insurance Lead tracking, Renewals, Property listings, Showing appointments, Loan pipeline',
            content: (
                <div className="space-y-4 text-surface-300 text-sm">
                    <div>
                        <strong className="text-white block mb-1">Lawyers & Accountants</strong>
                        Intake, Scheduling, Document portal, Billing
                    </div>
                    <div>
                        <strong className="text-white block mb-1">Real Estate & Insurance</strong>
                        Lead tracking, Renewals, Property listings, Showing appointments, Loan pipeline
                    </div>
                </div>
            )
        },
        {
            title: '🏋 Fitness & Entertainment',
            color: 'text-fuchsia-400',
            tags: 'Gyms & Studios Memberships, Check-in, Trainers, Class scheduling, Belt progression Event Planners, DJs, Venues Vendors, Clients, Bookings, Contracts, Payments, Shows, Merch, Event calendar, Ticket sales',
            content: (
                <div className="space-y-4 text-surface-300 text-sm">
                    <div>
                        <strong className="text-white block mb-1">Gyms & Studios</strong>
                        Memberships, Check-in, Trainers, Class scheduling, Belt progression
                    </div>
                    <div>
                        <strong className="text-white block mb-1">Event Planners, DJs, Venues</strong>
                        Vendors, Clients, Bookings, Contracts, Payments, Shows, Merch, Event calendar, Ticket sales
                    </div>
                </div>
            )
        },
        {
            title: '🎓 Education & Creative',
            color: 'text-purple-400',
            tags: 'Tutors & Training Scheduling, Payments, Student records, Instructor assignments, Certificates Photographers & Designers Booking, Contracts, Galleries, Deliverables, Client portal, Quotes',
            content: (
                <div className="space-y-4 text-surface-300 text-sm">
                    <div>
                        <strong className="text-white block mb-1">Tutors & Training</strong>
                        Scheduling, Payments, Student records, Instructor assignments, Certificates
                    </div>
                    <div>
                        <strong className="text-white block mb-1">Photographers & Designers</strong>
                        Booking, Contracts, Galleries, Deliverables, Client portal, Quotes
                    </div>
                </div>
            )
        },
        {
            title: '💻 Technology & Digital',
            color: 'text-cyan-400',
            tags: 'IT & Freelance & Agencies Customer Database, Projects, Client portal, Ticketing, Contracts, Help desk, Billing, Time tracking SaaS & Creators & Solo Support, Analytics, Merchandise, Memberships, Website, Invoicing',
            content: (
                <div className="space-y-4 text-surface-300 text-sm">
                    <div>
                        <strong className="text-white block mb-1">IT & Freelance & Agencies</strong>
                        Customer Database, Projects, Client portal, Ticketing, Contracts, Help desk, Billing, Time tracking
                    </div>
                    <div>
                        <strong className="text-white block mb-1">SaaS & Creators & Solo</strong>
                        Direct-to-Consumer (D2C) content, Media & Courses, Support, Analytics, Merchandise, Memberships, Invoicing
                    </div>
                </div>
            )
        },
        {
            title: '💒 Nonprofits & Community',
            color: 'text-rose-400',
            tags: 'Nonprofits & Religious Donations, Volunteers, Events, Forms, Customer Database, Email campaigns, Member management Government & Agriculture Citizen requests, Staff workflows, Produce inventory, Vendor management',
            content: (
                <div className="space-y-4 text-surface-300 text-sm">
                    <div>
                        <strong className="text-white block mb-1">Nonprofits & Religious</strong>
                        Donations, Volunteers, Events, Forms, Customer Database, Email campaigns, Member management
                    </div>
                    <div>
                        <strong className="text-white block mb-1">Government & Agriculture</strong>
                        Citizen requests, Staff workflows, Produce inventory, Vendor management
                    </div>
                </div>
            )
        },
        {
            title: '🛏 Hospitality & Pets',
            color: 'text-teal-400',
            tags: 'Hotels & Airbnb Reservations, Guest Customer Database, Cleaning schedules, Bookings, Site reservations Veterinary & Dog Walkers Appointments, Client communication, Route management, Recurring bookings',
            content: (
                <div className="space-y-4 text-surface-300 text-sm">
                    <div>
                        <strong className="text-white block mb-1">Hotels & Airbnb</strong>
                        Reservations, Guest Customer Database, Cleaning schedules, Bookings, Site reservations
                    </div>
                    <div>
                        <strong className="text-white block mb-1">Veterinary & Dog Walkers</strong>
                        Appointments, Client communication, Route management, Recurring bookings
                    </div>
                </div>
            )
        }
    ];

    return (
        <div className="min-h-screen py-8 sm:py-16 px-3 sm:px-6 lg:px-8 bg-surface-950 text-surface-50 overflow-x-hidden">
            
            {/* Header Actions */}
            <div className="max-w-6xl mx-auto flex items-center justify-between mb-6 sm:mb-8">
                <button 
                    onClick={() => {
                        if (window.history.state && window.history.state.idx > 0) {
                            navigate(-1);
                        } else {
                            navigate('/services');
                        }
                    }} 
                    className="flex items-center gap-2 text-surface-400 hover:text-surface-100 transition-colors cursor-pointer"
                >
                    <ArrowLeft className="w-5 h-5" />
                    <span className="font-medium">Back</span>
                </button>
            </div>

            <div className="max-w-6xl mx-auto space-y-16 sm:space-y-24">
                
                {/* Hero Section */}
                <header className="text-center space-y-6 sm:space-y-8 relative">
                    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-72 sm:w-96 h-72 sm:h-96 bg-blue-500/20 blur-[100px] rounded-full z-0 pointer-events-none"></div>
                    
                    <div className="relative z-10 px-1">
                        <div className="inline-flex items-center gap-2.5 px-4 sm:px-6 py-2 rounded-full glass-panel text-blue-400 text-xs sm:text-sm font-bold tracking-widest uppercase mb-4 sm:mb-6 border-blue-500/30">
                            <span className="w-2 h-2 rounded-full bg-blue-500 animate-ping"></span>
                            Meet Business Core OS
                        </div>
                        
                        <h1 className="text-3xl sm:text-5xl md:text-7xl font-extrabold tracking-tight leading-tight mb-4 sm:mb-6 break-words">
                            A Living Framework for <br className="hidden sm:inline" />
                            <span className="gradient-text">Your Business</span>
                        </h1>
                        
                        <p className="text-base sm:text-xl md:text-2xl text-slate-300 max-w-3xl mx-auto font-light leading-relaxed">
                            Stop paying monthly fees for five different apps. We build your website, direct-to-consumer content, online booking, payments, and customer list into one custom system you own outright.
                        </p>

                        <div className="mt-8 sm:mt-10 flex flex-wrap justify-center gap-4">
                            <button onClick={() => {
                                document.getElementById('modular-features-section')?.scrollIntoView({ behavior: 'smooth' });
                            }} className="w-full sm:w-auto px-6 sm:px-8 py-3.5 sm:py-4 bg-primary-500 text-black font-bold rounded-xl hover:bg-primary-400 transition-colors shadow-[0_0_20px_rgba(245,158,11,0.2)] cursor-pointer">
                                Tailor Your System & Inquire
                            </button>
                        </div>
                    </div>
                </header>

                {/* Admin Live Services Showcase (Desktop & Mobile) */}
                <section className="glass-panel rounded-2xl sm:rounded-[3rem] p-4 sm:p-8 md:p-12 relative overflow-hidden">
                    <div className="absolute top-0 right-0 w-96 h-96 bg-primary-500/10 blur-3xl rounded-full pointer-events-none"></div>
                    <div className="absolute bottom-0 left-0 w-96 h-96 bg-blue-500/10 blur-3xl rounded-full pointer-events-none"></div>

                    <div className="text-center max-w-3xl mx-auto mb-8 sm:mb-12 relative z-10">
                        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-primary-500/10 text-primary-400 text-xs font-bold uppercase tracking-wider mb-3 sm:mb-4 border border-primary-500/20">
                            <Layers className="w-3.5 h-3.5" /> All-In-One Toolkit
                        </div>
                        <h2 className="text-2xl sm:text-3xl md:text-5xl font-extrabold text-white mb-3 sm:mb-4">
                            Every Tool You Need. <span className="gradient-text block sm:inline">Zero Extra Subscriptions.</span>
                        </h2>
                        <p className="text-sm sm:text-base md:text-lg text-slate-300">
                            Instead of paying for ten separate apps, everything lives in one private admin center. View and manage it from your desk on your computer or in your pocket on your phone.
                        </p>
                    </div>

                    <div className="grid lg:grid-cols-12 gap-8 items-center relative z-10 max-w-6xl mx-auto">
                        
                        {/* Computer / Desktop Mockup (7 cols) */}
                        <div className="lg:col-span-7 flex flex-col items-center">
                            <div className="w-full">
                                {/* Screen & Lid */}
                                <div className="laptop-shell overflow-hidden">
                                    {/* Desktop Browser / App Header */}
                                    <div className="bg-slate-900/90 px-4 py-2.5 border-b border-white/10 flex items-center justify-between">
                                        <div className="flex items-center gap-2">
                                            <div className="w-2.5 h-2.5 rounded-full bg-rose-500"></div>
                                            <div className="w-2.5 h-2.5 rounded-full bg-amber-500"></div>
                                            <div className="w-2.5 h-2.5 rounded-full bg-emerald-500"></div>
                                            <div className="ml-3 px-3 py-0.5 rounded-md bg-slate-800/80 text-[11px] text-slate-400 font-mono border border-white/5 flex items-center gap-1.5">
                                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                                                admin.yourbusiness.com
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-2 text-[11px] text-slate-400">
                                            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                                            <span className="font-semibold text-slate-300">Live Operating System</span>
                                        </div>
                                    </div>

                                    {/* Desktop Viewport with slow continuous vertical scroll */}
                                    <div className="h-[300px] sm:h-[360px] bg-slate-950 overflow-hidden relative">
                                        {/* Top Quick Bar */}
                                        <div className="absolute top-0 inset-x-0 z-20 bg-slate-900/95 backdrop-blur px-3 sm:px-4 py-2 sm:py-2.5 border-b border-white/5 flex items-center justify-between text-xs">
                                            <div className="flex items-center gap-2 sm:gap-3">
                                                <span className="font-bold text-white text-[11px] sm:text-xs">Admin Center</span>
                                                <span className="text-slate-500 hidden sm:inline">|</span>
                                                <span className="text-emerald-400 font-medium text-[11px] sm:text-xs">{activeModules.length} Active</span>
                                            </div>
                                            <div className="flex items-center gap-2 sm:gap-3 text-slate-400 font-mono text-[10px] sm:text-[11px]">
                                                <span>Today: <strong className="text-white">$1,840</strong></span>
                                                <span className="hidden sm:inline">Orders: <strong className="text-white">24</strong></span>
                                            </div>
                                        </div>

                                        {/* Gradient edge fades for seamless scrolling */}
                                        <div className="absolute top-10 inset-x-0 h-8 bg-gradient-to-b from-slate-950 to-transparent z-10 pointer-events-none"></div>
                                        <div className="absolute bottom-0 inset-x-0 h-10 bg-gradient-to-t from-slate-950 to-transparent z-10 pointer-events-none"></div>

                                         {/* Scrolling Modules List (duplicated for seamless loop) - Plain Text Minimal */}
                                         <div className="animate-desktop-scroll pt-14 pb-6 px-3 sm:px-4">
                                             {/* Set 1 */}
                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 sm:gap-2 mb-2">
                                                {activeModules.map((service, idx) => (
                                                    <div key={`d1-${service.id || idx}`} className="bg-slate-900/80 border border-slate-800/80 rounded-lg px-2.5 sm:px-3 py-1.5 sm:py-2 flex items-center justify-between text-left gap-2">
                                                        <span className="text-xs font-medium text-slate-200 leading-snug truncate">{service.name}</span>
                                                        <span className="text-[9px] sm:text-[10px] text-slate-500 uppercase font-mono shrink-0 whitespace-nowrap">{service.category}</span>
                                                    </div>
                                                ))}
                                            </div>

                                            {/* Set 2 (Duplicate for seamless continuous scroll) */}
                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 sm:gap-2">
                                                {activeModules.map((service, idx) => (
                                                    <div key={`d2-${service.id || idx}`} className="bg-slate-900/80 border border-slate-800/80 rounded-lg px-2.5 sm:px-3 py-1.5 sm:py-2 flex items-center justify-between text-left gap-2">
                                                        <span className="text-xs font-medium text-slate-200 leading-snug truncate">{service.name}</span>
                                                        <span className="text-[9px] sm:text-[10px] text-slate-500 uppercase font-mono shrink-0 whitespace-nowrap">{service.category}</span>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    </div>
                                </div>
                                {/* Laptop Base & Lip */}
                                <div className="laptop-base relative">
                                    <div className="laptop-notch"></div>
                                </div>
                            </div>
                        </div>

                        {/* Mobile Phone Mockup with Animated Touch Gesture (5 cols) */}
                        <div className="lg:col-span-5 flex flex-col items-center w-full">
                            <div className="w-full max-w-[280px] sm:max-w-[300px]">
                                <div className="phone-shell p-2.5 relative">
                                    {/* Dynamic Island */}
                                    <div className="phone-island flex items-center justify-center">
                                        <div className="w-2.5 h-2.5 rounded-full bg-slate-900 mr-2 border border-slate-800"></div>
                                        <div className="w-1.5 h-1.5 rounded-full bg-blue-950"></div>
                                    </div>

                                    {/* Phone Screen */}
                                    <div className="bg-slate-950 rounded-[2rem] overflow-hidden relative h-[420px] border border-white/5 flex flex-col">
                                        
                                        {/* Status bar */}
                                        <div className="pt-3 px-5 pb-1 flex justify-between items-center text-[11px] text-slate-400 font-semibold bg-slate-950 shrink-0 z-20">
                                            <span>9:41</span>
                                            <div className="flex items-center gap-1.5">
                                                <span>5G</span>
                                                <div className="w-4 h-2 border border-slate-400 rounded-sm p-0.5 flex items-center">
                                                    <div className="h-full w-full bg-slate-400 rounded-2xs"></div>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Mobile App Header */}
                                        <div className="px-4 py-2 border-b border-white/5 flex items-center justify-between bg-slate-900 shrink-0 z-20 shadow-md">
                                            <div>
                                                <div className="text-[10px] uppercase font-bold text-emerald-400 tracking-wider">Pocket Admin</div>
                                                <div className="text-xs font-extrabold text-white">Business Core OS</div>
                                            </div>
                                            <div className="w-6 h-6 rounded-full bg-primary-500/20 text-primary-400 text-xs font-bold flex items-center justify-center border border-primary-500/30">
                                                ⚡
                                            </div>
                                        </div>

                                        {/* Inner Scrolling Area (Clips modules cleanly below header) */}
                                        <div className="relative flex-1 overflow-hidden">
                                            {/* Top and bottom fades */}
                                            <div className="absolute top-0 inset-x-0 h-6 bg-gradient-to-b from-slate-950 to-transparent z-10 pointer-events-none"></div>
                                            <div className="absolute bottom-0 inset-x-0 h-8 bg-gradient-to-t from-slate-950 to-transparent z-10 pointer-events-none"></div>

                                            {/* Animated pointing finger gesture */}
                                            <div className="absolute inset-0 pointer-events-none z-30 flex items-center justify-center">
                                                <div className="relative animate-finger-swipe flex flex-col items-center">
                                                    {/* Pulse ring indicating screen touch */}
                                                    <div className="absolute -top-1 -left-1 w-8 h-8 rounded-full bg-emerald-400/30 border border-emerald-400 tap-ripple pointer-events-none"></div>
                                                    
                                                    {/* Stylized Touch Pointer Hand */}
                                                    <svg 
                                                        className="w-11 h-11 text-white filter drop-shadow-[0_6px_14px_rgba(0,0,0,0.9)]" 
                                                        viewBox="0 0 24 24" 
                                                        fill="none"
                                                    >
                                                        <path 
                                                            d="M8.5 12.5V3.5a1.5 1.5 0 0 1 3 0v7.5" 
                                                            stroke="#ffffff" 
                                                            strokeWidth="1.8" 
                                                            strokeLinecap="round" 
                                                            fill="#0f172a" 
                                                        />
                                                        <path 
                                                            d="M11.5 9.5a1.5 1.5 0 0 1 3 0v3" 
                                                            stroke="#ffffff" 
                                                            strokeWidth="1.8" 
                                                            strokeLinecap="round" 
                                                            fill="#0f172a" 
                                                        />
                                                        <path 
                                                            d="M14.5 11.5a1.5 1.5 0 0 1 3 0v3" 
                                                            stroke="#ffffff" 
                                                            strokeWidth="1.8" 
                                                            strokeLinecap="round" 
                                                            fill="#0f172a" 
                                                        />
                                                        <path 
                                                            d="M17.5 13.5a1.5 1.5 0 0 1 3 0v2.5c0 4-3 7-7 7h-2c-2.5 0-4-1.2-5.5-2.8L4.5 18a1.5 1.5 0 0 1 2.2-2l2.3 2" 
                                                            stroke="#ffffff" 
                                                            strokeWidth="1.8" 
                                                            strokeLinecap="round" 
                                                            strokeLinejoin="round" 
                                                            fill="#0f172a" 
                                                        />
                                                    </svg>
                                                </div>
                                            </div>

                                             {/* Phone vertical scrolling modules - Plain Text Minimal */}
                                            <div className="animate-mobile-scroll pt-2 pb-6 px-3">
                                                {/* Set 1 */}
                                                <div className="space-y-1.5 mb-1.5">
                                                    {activeModules.map((service, idx) => (
                                                        <div key={`m1-${service.id || idx}`} className="bg-slate-900/90 border border-slate-800 rounded-lg px-3 py-2 flex items-center justify-between text-left shadow-sm gap-2">
                                                            <span className="text-xs font-medium text-slate-200 leading-snug">{service.name}</span>
                                                            <span className="text-[9px] text-slate-500 uppercase shrink-0 whitespace-nowrap">{service.category}</span>
                                                        </div>
                                                    ))}
                                                </div>

                                                {/* Set 2 (Duplicate for continuous loop) */}
                                                <div className="space-y-1.5">
                                                    {activeModules.map((service, idx) => (
                                                        <div key={`m2-${service.id || idx}`} className="bg-slate-900/90 border border-slate-800 rounded-lg px-3 py-2 flex items-center justify-between text-left shadow-sm gap-2">
                                                            <span className="text-xs font-medium text-slate-200 leading-snug">{service.name}</span>
                                                            <span className="text-[9px] text-slate-500 uppercase shrink-0 whitespace-nowrap">{service.category}</span>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        </div>

                                        {/* Home indicator bar at bottom */}
                                        <div className="py-2 flex justify-center bg-slate-950 z-20 shrink-0">
                                            <div className="w-24 h-1 bg-white/25 rounded-full"></div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                    </div>
                </section>

                {/* AI Editor Context - The Old Way vs The New Way */}
                <section className="glass-panel rounded-2xl sm:rounded-[3rem] p-4 sm:p-8 md:p-16 relative overflow-hidden">
                    <div className="absolute top-0 right-0 w-64 h-64 bg-emerald-500/10 blur-3xl rounded-full pointer-events-none"></div>
                    
                    <div className="text-center mb-10 sm:mb-16 relative z-10">
                        <h2 className="text-2xl sm:text-3xl md:text-5xl font-bold mb-4 sm:mb-6">A System That <span className="text-emerald-400">Listens To You</span></h2>
                        <p className="text-base sm:text-xl text-surface-300 max-w-3xl mx-auto">
                            Business Core OS comes with a deeply integrated AI assistant. You don't need to know how to code, and you don't need to pay developers for every tiny update. You can evolve your digital infrastructure simply by describing what you need.
                        </p>
                    </div>

                    <div className="grid md:grid-cols-2 gap-8 sm:gap-10 items-stretch relative z-10">
                        <div className="bg-surface-900/40 p-5 sm:p-8 rounded-2xl sm:rounded-3xl border border-rose-500/20 relative flex flex-col pt-8 sm:pt-8">
                            <div className="inline-block self-start sm:absolute sm:-top-4 sm:-left-4 bg-rose-500 text-white font-bold px-3.5 sm:px-4 py-1 rounded-full text-xs sm:text-sm sm:transform sm:-rotate-3 shadow-lg mb-4 sm:mb-0">What you're probably dealing with now</div>
                            <h3 className="text-xl sm:text-2xl font-bold mb-4 sm:mb-6 text-rose-400">The Old Way is Broken</h3>
                            <div className="space-y-4 sm:space-y-6 flex-grow">
                                <div className="bg-rose-950/50 border border-rose-500/20 rounded-xl sm:rounded-2xl p-4 sm:p-6">
                                    <p className="text-rose-200 italic font-light text-sm sm:text-base">"I need to add a new service, change my prices, and add a booking form."</p>
                                </div>
                                <div className="flex items-start gap-3 sm:gap-4 text-surface-400 text-sm sm:text-base">
                                    <span className="text-rose-400 mt-1 text-base sm:text-lg">✕</span>
                                    <span>You wait days for an agency to reply, only for the developer to say: <br/><strong className="text-white">"That will be another $500 and/or I'll get to it next week."</strong></span>
                                </div>
                            </div>
                        </div>
                        
                        <div className="bg-emerald-900/10 p-5 sm:p-8 rounded-2xl sm:rounded-3xl border border-emerald-500/30 relative flex flex-col pt-8 sm:pt-8">
                            <div className="inline-block self-start sm:absolute sm:-top-4 sm:-right-4 bg-emerald-500 text-black font-bold px-3.5 sm:px-4 py-1 rounded-full text-xs sm:text-sm sm:transform sm:rotate-3 shadow-lg mb-4 sm:mb-0">Included in BCOS</div>
                            <h3 className="text-xl sm:text-2xl font-bold mb-4 sm:mb-6 text-emerald-400">The New Way</h3>
                            <div className="space-y-4 sm:space-y-6 flex-grow">
                                <div>
                                    <p className="text-emerald-200 font-medium mb-2.5 sm:mb-3 text-sm sm:text-base">You open your AI Dashboard and type:</p>
                                    <div className="bg-black/50 p-3.5 sm:p-5 rounded-xl font-mono text-xs sm:text-sm text-emerald-400 border border-emerald-500/20 shadow-inner break-words">
                                        &gt; "Add a catering section under services. Include three packages, a quote request button, and match my current branding."
                                    </div>
                                </div>
                                <div className="flex items-start gap-3 sm:gap-4 text-emerald-300 text-sm sm:text-base">
                                    <span className="text-emerald-400 mt-1 text-base sm:text-lg">✓</span>
                                    <span><strong className="text-white">Result:</strong> Just describe what you want to AI, and your live site will reflect that change when it's done.</span>
                                </div>
                            </div>
                        </div>
                    </div>
                </section>

                {/* Hardware-Free Mobile Systems: Tap to Pay & Time Clock */}
                <section className="glass-panel rounded-2xl sm:rounded-[3rem] p-4 sm:p-8 md:p-14 relative overflow-hidden">
                    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-emerald-500/10 blur-[120px] rounded-full pointer-events-none"></div>

                    <div className="text-center max-w-3xl mx-auto mb-10 sm:mb-14 relative z-10">
                        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-500/10 text-emerald-400 text-xs font-bold uppercase tracking-wider mb-3 sm:mb-4 border border-emerald-500/30">
                            <Zap className="w-3.5 h-3.5" /> No Extra Equipment Needed
                        </div>
                        <h2 className="text-2xl sm:text-3xl md:text-5xl font-extrabold text-white mb-3 sm:mb-4">
                            Your Phone Is Your Register. <br className="hidden sm:inline" />
                            <span className="gradient-text block sm:inline">Your Phone Is Your Time Clock.</span>
                        </h2>
                        <p className="text-sm sm:text-base md:text-lg text-slate-300">
                            No $400 dedicated terminals. No $60/month hardware leases. No clunky punch-card machines. Everything runs directly on the smartphones you and your employees already carry.
                        </p>
                    </div>

                    <div className="grid lg:grid-cols-2 gap-8 sm:gap-12 items-stretch relative z-10 max-w-5xl mx-auto">
                        
                        {/* 1. Stripe & Square Tap to Pay Phone */}
                        <div className="bg-slate-900/60 rounded-2xl sm:rounded-3xl p-4 sm:p-8 border border-emerald-500/20 flex flex-col items-center">
                            <div className="w-full flex items-center justify-between mb-4 sm:mb-6 pb-3 sm:pb-4 border-b border-white/10">
                                <div>
                                    <span className="text-[10px] sm:text-xs uppercase font-bold text-emerald-400 tracking-wider">Payments</span>
                                    <h3 className="text-lg sm:text-xl font-bold text-white">Tap to Pay on Phone</h3>
                                </div>
                                <span className="text-[10px] sm:text-xs font-semibold px-2 sm:px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                                    Stripe & Square
                                </span>
                            </div>

                            {/* Phone Shell */}
                            <div className="w-full max-w-[260px] sm:max-w-[280px] my-2">
                                <div className="phone-shell p-2 sm:p-2.5 relative">
                                    <div className="phone-island flex items-center justify-center">
                                        <div className="w-2.5 h-2.5 rounded-full bg-slate-900 mr-2 border border-slate-800"></div>
                                        <div className="w-1.5 h-1.5 rounded-full bg-blue-950"></div>
                                    </div>

                                    <div className="bg-slate-950 rounded-[2rem] overflow-hidden relative h-[420px] sm:h-[430px] border border-white/5 flex flex-col p-3 sm:p-4">
                                        {/* Status bar */}
                                        <div className="pt-1 pb-3 flex justify-between items-center text-[11px] text-slate-400 font-semibold shrink-0">
                                            <span>9:41</span>
                                            <div className="flex items-center gap-1.5">
                                                <span>5G</span>
                                                <div className="w-4 h-2 border border-slate-400 rounded-sm p-0.5 flex items-center">
                                                    <div className="h-full w-full bg-slate-400 rounded-2xs"></div>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Screen content: Tap to pay UI */}
                                        <div className="text-center mt-1">
                                            <div className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Amount Due</div>
                                            <div className="text-2xl sm:text-3xl font-extrabold text-white mt-1">$48.50</div>
                                            <div className="text-[10px] sm:text-[11px] text-slate-400 mt-0.5">Order #1042 • 2 Items</div>
                                        </div>

                                        {/* Animated Contactless Zone */}
                                        <div className="my-auto relative flex flex-col items-center justify-center py-4">
                                            {/* Concentric NFC pulsing rings */}
                                            <div className="absolute w-32 h-32 rounded-full border border-emerald-500/30 animate-nfc-pulse pointer-events-none"></div>
                                            <div className="absolute w-24 h-24 rounded-full border border-emerald-400/40 animate-ping pointer-events-none"></div>
                                            
                                            {/* Floating credit card graphic */}
                                            <div className="relative z-10 animate-card-tap mb-2">
                                                <div className="w-32 sm:w-36 h-20 sm:h-22 rounded-xl bg-gradient-to-tr from-slate-800 to-slate-700 p-2.5 sm:p-3 border border-white/20 shadow-xl flex flex-col justify-between">
                                                    <div className="flex justify-between items-center">
                                                        <div className="w-5 h-4 bg-amber-400/80 rounded-sm"></div>
                                                        <Wifi className="w-4 h-4 text-white rotate-90" />
                                                    </div>
                                                    <div className="flex justify-between items-end">
                                                        <span className="text-[9px] font-mono text-slate-300">•••• 4242</span>
                                                        <span className="text-[9px] font-bold text-white">Apple Pay</span>
                                                    </div>
                                                </div>
                                            </div>

                                            <div className="text-xs font-bold text-emerald-400 flex items-center gap-1.5 mt-2">
                                                <Wifi className="w-3.5 h-3.5 rotate-90" /> Hold card or phone to top
                                            </div>
                                        </div>

                                        {/* Success pill */}
                                        <div className="mt-auto bg-emerald-500/10 border border-emerald-500/30 rounded-xl p-2 sm:p-2.5 text-center">
                                            <div className="text-xs font-bold text-emerald-300 flex items-center justify-center gap-1.5">
                                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> Payment Approved
                                            </div>
                                            <div className="text-[9px] sm:text-[10px] text-slate-400 mt-0.5">Receipt sent via text & email</div>
                                        </div>

                                        {/* Home indicator */}
                                        <div className="pt-2 flex justify-center">
                                            <div className="w-24 h-1 bg-white/25 rounded-full"></div>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Dense feature points */}
                            <ul className="w-full space-y-2.5 text-xs sm:text-sm text-slate-300 mt-5 sm:mt-6 pt-4 border-t border-white/10">
                                <li className="flex items-start gap-2.5">
                                    <span className="text-emerald-400 font-bold shrink-0">✓</span>
                                    <span><strong>Accepts all contactless payments:</strong> Apple Pay, Google Pay, and chip cards tapped to your phone.</span>
                                </li>
                                <li className="flex items-start gap-2.5">
                                    <span className="text-emerald-400 font-bold shrink-0">✓</span>
                                    <span><strong>Zero hardware fees:</strong> No Bluetooth card readers to charge, lose, or pair.</span>
                                </li>
                                <li className="flex items-start gap-2.5">
                                    <span className="text-emerald-400 font-bold shrink-0">✓</span>
                                    <span><strong>Direct bank payout:</strong> Money settles natively into your verified Stripe or Square account.</span>
                                </li>
                            </ul>
                        </div>

                        {/* 2. Employee Time Clock & Payroll Phone */}
                        <div className="bg-slate-900/60 rounded-2xl sm:rounded-3xl p-4 sm:p-8 border border-blue-500/20 flex flex-col items-center">
                            <div className="w-full flex items-center justify-between mb-4 sm:mb-6 pb-3 sm:pb-4 border-b border-white/10">
                                <div>
                                    <span className="text-[10px] sm:text-xs uppercase font-bold text-blue-400 tracking-wider">Staff Management</span>
                                    <h3 className="text-lg sm:text-xl font-bold text-white">Mobile Time Clock</h3>
                                </div>
                                <span className="text-[10px] sm:text-xs font-semibold px-2 sm:px-2.5 py-1 rounded-full bg-blue-500/15 text-blue-300 border border-blue-500/30">
                                    Live GPS & PIN
                                </span>
                            </div>

                            {/* Phone Shell */}
                            <div className="w-full max-w-[260px] sm:max-w-[280px] my-2">
                                <div className="phone-shell p-2 sm:p-2.5 relative">
                                    <div className="phone-island flex items-center justify-center">
                                        <div className="w-2.5 h-2.5 rounded-full bg-slate-900 mr-2 border border-slate-800"></div>
                                        <div className="w-1.5 h-1.5 rounded-full bg-blue-950"></div>
                                    </div>

                                    <div className="bg-slate-950 rounded-[2rem] overflow-hidden relative h-[420px] sm:h-[430px] border border-white/5 flex flex-col p-3 sm:p-4">
                                        {/* Status bar */}
                                        <div className="pt-1 pb-3 flex justify-between items-center text-[11px] text-slate-400 font-semibold shrink-0">
                                            <span>9:41</span>
                                            <div className="flex items-center gap-1.5">
                                                <span>5G</span>
                                                <div className="w-4 h-2 border border-slate-400 rounded-sm p-0.5 flex items-center">
                                                    <div className="h-full w-full bg-slate-400 rounded-2xs"></div>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Staff Header */}
                                        <div className="flex items-center justify-between bg-slate-900/80 p-2 sm:p-2.5 rounded-xl border border-white/5">
                                            <div className="flex items-center gap-2 sm:gap-2.5">
                                                <div className="w-7 sm:w-8 h-7 sm:h-8 rounded-full bg-blue-500/20 text-blue-400 font-bold flex items-center justify-center text-xs border border-blue-500/30">
                                                    SJ
                                                </div>
                                                <div className="text-left">
                                                    <div className="text-xs font-bold text-white">Sarah Jenkins</div>
                                                    <div className="text-[9px] sm:text-[10px] text-slate-400">Shift Lead • Main Location</div>
                                                </div>
                                            </div>
                                            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                                        </div>

                                        {/* Live Shift Counter */}
                                        <div className="text-center my-auto py-2">
                                            <div className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Current Shift</div>
                                            <div className="text-2xl sm:text-3xl font-mono font-extrabold text-blue-400 tracking-tight mt-1">
                                                05:14:28
                                            </div>
                                            <div className="text-[10px] text-slate-400 mt-1">Clocked in at 8:30 AM</div>

                                            {/* Clock Out / Break action */}
                                            <div className="grid grid-cols-2 gap-2 mt-3 sm:mt-4 pointer-events-none select-none">
                                                <button tabIndex={-1} className="py-2 px-2.5 sm:px-3 rounded-lg bg-amber-500/20 text-amber-300 border border-amber-500/30 text-[10px] sm:text-[11px] font-bold">
                                                    Start Break
                                                </button>
                                                <button tabIndex={-1} className="py-2 px-2.5 sm:px-3 rounded-lg bg-rose-500/20 text-rose-300 border border-rose-500/30 text-[10px] sm:text-[11px] font-bold">
                                                    Clock Out
                                                </button>
                                            </div>
                                        </div>

                                        {/* Pay period summary card */}
                                        <div className="mt-auto bg-slate-900/80 border border-white/5 rounded-xl p-2 sm:p-2.5 text-left">
                                            <div className="flex justify-between items-center text-[10px] sm:text-[11px] mb-1">
                                                <span className="text-slate-400">Weekly Total:</span>
                                                <span className="font-bold text-white">38.5 hrs</span>
                                            </div>
                                            <div className="flex justify-between items-center text-[10px] sm:text-[11px]">
                                                <span className="text-slate-400">Estimated Gross:</span>
                                                <span className="font-bold text-emerald-400">$770.00</span>
                                            </div>
                                            <div className="text-[9px] text-slate-500 mt-1">Synced to Admin Payroll module</div>
                                        </div>

                                        {/* Home indicator */}
                                        <div className="pt-2 flex justify-center">
                                            <div className="w-24 h-1 bg-white/25 rounded-full"></div>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Dense feature points */}
                            <ul className="w-full space-y-2.5 text-xs sm:text-sm text-slate-300 mt-5 sm:mt-6 pt-4 border-t border-white/10">
                                <li className="flex items-start gap-2.5">
                                    <span className="text-blue-400 font-bold shrink-0">✓</span>
                                    <span><strong>Clock in from phone or tablet:</strong> Optional GPS geofencing confirms staff are actually on site.</span>
                                </li>
                                <li className="flex items-start gap-2.5">
                                    <span className="text-blue-400 font-bold shrink-0">✓</span>
                                    <span><strong>Automated payroll math:</strong> Regular hours, overtime, and wage totals calculate automatically.</span>
                                </li>
                                <li className="flex items-start gap-2.5">
                                    <span className="text-blue-400 font-bold shrink-0">✓</span>
                                    <span><strong>No physical punch clock:</strong> Save hundreds on hardware and never buy punch cards again.</span>
                                </li>
                            </ul>
                        </div>

                    </div>
                </section>

                {/* Smart Business Card Systems & Direct-to-Consumer Engine */}
                <section className="glass-panel rounded-2xl sm:rounded-[3rem] p-4 sm:p-8 md:p-14 relative overflow-hidden">
                    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-purple-500/10 blur-[130px] rounded-full pointer-events-none"></div>

                    <div className="text-center max-w-3xl mx-auto mb-10 sm:mb-14 relative z-10">
                        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-purple-500/10 text-purple-400 text-xs font-bold uppercase tracking-wider mb-3 sm:mb-4 border border-purple-500/30">
                            <Sparkles className="w-3.5 h-3.5" /> Frictionless Growth
                        </div>
                        <h2 className="text-2xl sm:text-3xl md:text-5xl font-extrabold text-white mb-3 sm:mb-4">
                            Smart Business Cards. <br className="hidden sm:inline" />
                            <span className="gradient-text block sm:inline">Direct-To-Consumer Content.</span>
                        </h2>
                        <p className="text-sm sm:text-base md:text-lg text-slate-300">
                            Exchange contacts in one tap and turn casual connections into direct followers, subscribers, and paying customers without giving algorithms a cut.
                        </p>
                    </div>

                    <div className="grid lg:grid-cols-2 gap-8 sm:gap-12 items-stretch relative z-10 max-w-5xl mx-auto">
                        
                        {/* 1. Smart Business Card with Live CRM Connection */}
                        <div className="bg-slate-900/60 rounded-2xl sm:rounded-3xl p-4 sm:p-8 border border-purple-500/20 flex flex-col items-center">
                            <div className="w-full flex items-center justify-between mb-4 sm:mb-6 pb-3 sm:pb-4 border-b border-white/10">
                                <div>
                                    <span className="text-[10px] sm:text-xs uppercase font-bold text-purple-400 tracking-wider">Networking & CRM</span>
                                    <h3 className="text-lg sm:text-xl font-bold text-white">Smart Card & Tap Exchange</h3>
                                </div>
                                <span className="text-[10px] sm:text-xs font-semibold px-2 sm:px-2.5 py-1 rounded-full bg-purple-500/15 text-purple-300 border border-purple-500/30 flex items-center gap-1">
                                    <Wifi className="w-3 h-3 rotate-90" /> NFC + QR
                                </span>
                            </div>

                            {/* Animated Physical Card Shell */}
                            <div className="w-full max-w-[280px] sm:max-w-[320px] my-4 [perspective:1000px]">
                                <div className="animate-card-tilt relative rounded-2xl bg-gradient-to-tr from-slate-950 via-slate-900 to-slate-800 p-5 border border-white/15 shadow-[0_20px_50px_rgba(0,0,0,0.8),0_0_30px_rgba(168,85,247,0.2)] flex flex-col justify-between h-[180px] sm:h-[195px] overflow-hidden">
                                    {/* Holographic Sheen */}
                                    <div className="absolute -top-12 -right-12 w-32 h-32 bg-gradient-to-br from-purple-400/20 to-blue-400/10 blur-xl rounded-full pointer-events-none"></div>

                                    {/* Top Card Info */}
                                    <div className="flex justify-between items-start relative z-10">
                                        <div className="flex items-center gap-2">
                                            <div className="w-8 h-8 rounded-lg bg-purple-500/20 text-purple-300 font-extrabold flex items-center justify-center text-xs border border-purple-500/40">
                                                OS
                                            </div>
                                            <div>
                                                <div className="text-xs font-extrabold text-white">Your Business Name</div>
                                                <div className="text-[9px] text-slate-400">Founder & Owner</div>
                                            </div>
                                        </div>
                                        <Wifi className="w-4 h-4 text-purple-400 rotate-90 animate-pulse" />
                                    </div>

                                    {/* Center Chip Graphic */}
                                    <div className="flex items-center gap-2 relative z-10">
                                        <div className="w-9 h-6 rounded-md bg-gradient-to-br from-amber-400 to-amber-600 border border-amber-300/40 flex items-center justify-center shadow-inner">
                                            <div className="w-6 h-3 border border-amber-800/40 rounded-2xs"></div>
                                        </div>
                                        <span className="text-[9px] font-mono text-slate-400 tracking-wider">TAP TO CONNECT</span>
                                    </div>

                                    {/* Bottom Card Action Details */}
                                    <div className="flex justify-between items-end relative z-10 border-t border-white/10 pt-2">
                                        <div className="text-[9px] text-slate-300 font-mono">
                                            Auto-Saves to Phone Contacts
                                        </div>
                                        <div className="w-6 h-6 rounded bg-white/10 flex items-center justify-center text-white">
                                            <QrCode className="w-3.5 h-3.5" />
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Live Connection Simulation Banner */}
                            <div className="w-full bg-slate-950/80 border border-purple-500/30 rounded-xl p-3 my-2 text-left">
                                <div className="flex items-center justify-between mb-1.5">
                                    <div className="flex items-center gap-2">
                                        <span className="w-2 h-2 rounded-full bg-purple-400 animate-ping"></span>
                                        <span className="text-xs font-bold text-white">Frictionless 2-Way Exchange</span>
                                    </div>
                                    <span className="text-[10px] text-purple-300 font-mono font-semibold">1-Tap Synced</span>
                                </div>
                                <p className="text-[11px] text-slate-400 leading-snug">
                                    When they tap your card, your vCard saves instantly to their phone, and they can send you their phone number back in 5 seconds—logging directly into your in-house CRM.
                                </p>
                            </div>

                            {/* Dense feature points */}
                            <ul className="w-full space-y-2.5 text-xs sm:text-sm text-slate-300 mt-4 pt-4 border-t border-white/10">
                                <li className="flex items-start gap-2.5">
                                    <span className="text-purple-400 font-bold shrink-0">✓</span>
                                    <span><strong>Never buy paper cards again:</strong> One sleek durable physical card or digital wallet pass for lifetime networking.</span>
                                </li>
                                <li className="flex items-start gap-2.5">
                                    <span className="text-purple-400 font-bold shrink-0">✓</span>
                                    <span><strong>Two-way contact capture:</strong> Collect lead names, phone numbers, and notes straight into your built-in CRM database.</span>
                                </li>
                                <li className="flex items-start gap-2.5">
                                    <span className="text-purple-400 font-bold shrink-0">✓</span>
                                    <span><strong>Instant SMS follow-up:</strong> Automatically triggers greeting text or booking link the moment you tap.</span>
                                </li>
                            </ul>

                            {/* Direct Showcase Link to Smart NFC Products, Paper & Stickers */}
                            <div className="w-full mt-4 pt-4 border-t border-white/10">
                                <Link
                                    to="/nfc"
                                    className="w-full py-2.5 px-4 bg-purple-500/15 hover:bg-purple-500/25 border border-purple-500/40 hover:border-purple-500/60 rounded-xl text-purple-200 text-xs font-bold transition-all flex items-center justify-between group shadow-sm"
                                >
                                    <span className="flex items-center gap-2">
                                        <Sparkles className="w-4 h-4 text-purple-400" />
                                        <span>Explore Smart Cards, NFC Paper & Stickers</span>
                                    </span>
                                    <ArrowRight className="w-4 h-4 text-purple-400 group-hover:translate-x-1 transition-transform" />
                                </Link>
                            </div>
                        </div>

                        {/* 2. Direct-to-Consumer (D2C) Content Engine */}
                        <div className="bg-slate-900/60 rounded-2xl sm:rounded-3xl p-4 sm:p-8 border border-blue-500/20 flex flex-col items-center">
                            <div className="w-full flex items-center justify-between mb-4 sm:mb-6 pb-3 sm:pb-4 border-b border-white/10">
                                <div>
                                    <span className="text-[10px] sm:text-xs uppercase font-bold text-blue-400 tracking-wider">Creator & Brand Ownership</span>
                                    <h3 className="text-lg sm:text-xl font-bold text-white">Direct-to-Consumer Engine</h3>
                                </div>
                                <span className="text-[10px] sm:text-xs font-semibold px-2 sm:px-2.5 py-1 rounded-full bg-blue-500/15 text-blue-300 border border-blue-500/30 flex items-center gap-1">
                                    <Video className="w-3 h-3" /> Media & Members
                                </span>
                            </div>

                            {/* Stream & Media Player Card Simulation */}
                            <div className="w-full max-w-[280px] sm:max-w-[320px] my-4">
                                <div className="animate-stream-float rounded-2xl bg-slate-950 border border-white/15 p-3.5 shadow-[0_20px_50px_rgba(0,0,0,0.8),0_0_30px_rgba(59,130,246,0.2)]">
                                    {/* Video / Content Preview Window */}
                                    <div className="relative aspect-video rounded-xl bg-gradient-to-tr from-slate-900 to-slate-800 overflow-hidden flex items-center justify-center border border-white/10 mb-3 group">
                                        <div className="absolute top-2 left-2 flex items-center gap-1.5 bg-rose-500/90 text-white text-[9px] font-bold px-2 py-0.5 rounded-full shadow">
                                            <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse"></span>
                                            EXCLUSIVE D2C
                                        </div>
                                        <div className="w-10 h-10 rounded-full bg-blue-500/80 text-white flex items-center justify-center pl-0.5 shadow-lg shadow-blue-500/50">
                                            <Play className="w-4 h-4 fill-white" />
                                        </div>
                                        <div className="absolute bottom-2 inset-x-2 flex justify-between items-center text-[10px] text-white/90 bg-black/60 px-2.5 py-1 rounded-lg backdrop-blur">
                                            <span className="font-semibold truncate">Masterclass • Direct Stream</span>
                                            <span className="font-mono text-emerald-400 font-bold shrink-0">$0 Cut to Big Tech</span>
                                        </div>
                                    </div>

                                    {/* Content Creator Quick Stats */}
                                    <div className="grid grid-cols-3 gap-2 text-center pt-1">
                                        <div className="bg-slate-900/90 border border-white/5 rounded-lg p-1.5">
                                            <div className="text-[9px] text-slate-400">Subscribers</div>
                                            <div className="text-xs font-bold text-white">1,420</div>
                                        </div>
                                        <div className="bg-slate-900/90 border border-white/5 rounded-lg p-1.5">
                                            <div className="text-[9px] text-slate-400">D2C Sales</div>
                                            <div className="text-xs font-bold text-emerald-400">100% Retained</div>
                                        </div>
                                        <div className="bg-slate-900/90 border border-white/5 rounded-lg p-1.5">
                                            <div className="text-[9px] text-slate-400">Platform Cut</div>
                                            <div className="text-xs font-bold text-blue-400">0% Paid</div>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Live Connection Simulation Banner */}
                            <div className="w-full bg-slate-950/80 border border-blue-500/30 rounded-xl p-3 my-2 text-left">
                                <div className="flex items-center justify-between mb-1.5">
                                    <div className="flex items-center gap-2">
                                        <span className="w-2 h-2 rounded-full bg-blue-400 animate-ping"></span>
                                        <span className="text-xs font-bold text-white">Full Audience Sovereignty</span>
                                    </div>
                                    <span className="text-[10px] text-blue-300 font-mono font-semibold">Direct Access</span>
                                </div>
                                <p className="text-[11px] text-slate-400 leading-snug">
                                    Stream audio, sell video courses, publish member updates, and drop digital merch directly to your followers without paying 30% app store taxes or fighting social algorithms.
                                </p>
                            </div>

                            {/* Dense feature points */}
                            <ul className="w-full space-y-2.5 text-xs sm:text-sm text-slate-300 mt-4 pt-4 border-t border-white/10">
                                <li className="flex items-start gap-2.5">
                                    <span className="text-blue-400 font-bold shrink-0">✓</span>
                                    <span><strong>Zero third-party cuts:</strong> You keep 100% of your course, subscriber, and direct digital sales.</span>
                                </li>
                                <li className="flex items-start gap-2.5">
                                    <span className="text-blue-400 font-bold shrink-0">✓</span>
                                    <span><strong>Unrestricted audience reach:</strong> No algorithms muting your reach; message every customer via email & SMS.</span>
                                </li>
                                <li className="flex items-start gap-2.5">
                                    <span className="text-blue-400 font-bold shrink-0">✓</span>
                                    <span><strong>Gated member portals:</strong> Native paywalls, member login, and exclusive download vaults built-in.</span>
                                </li>
                            </ul>
                        </div>

                    </div>
                </section>

                {/* 100% Private In-House Data Ownership */}
                <section className="glass-panel rounded-2xl sm:rounded-[3rem] p-4 sm:p-8 md:p-14 relative overflow-hidden border border-emerald-500/20">
                    <div className="absolute top-0 right-0 w-80 h-80 bg-emerald-500/10 blur-[100px] rounded-full pointer-events-none"></div>
                    <div className="absolute bottom-0 left-0 w-80 h-80 bg-blue-500/10 blur-[100px] rounded-full pointer-events-none"></div>

                    <div className="text-center max-w-3xl mx-auto mb-10 sm:mb-14 relative z-10">
                        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-500/10 text-emerald-400 text-xs font-bold uppercase tracking-wider mb-3 sm:mb-4 border border-emerald-500/30">
                            <Lock className="w-3.5 h-3.5" /> 100% Private Data Ownership
                        </div>
                        <h2 className="text-2xl sm:text-3xl md:text-5xl font-extrabold text-white mb-3 sm:mb-4">
                            Your Data Stays In-House. <br className="hidden sm:inline" />
                            <span className="gradient-text block sm:inline">I See Zero Of It.</span>
                        </h2>
                        <p className="text-sm sm:text-base md:text-lg text-slate-300">
                            Most software companies rent you an app while storing your customer records, revenue, and messages on their servers to train algorithms. With Business Core OS, your system lives in your own private cloud vault that only you can access.
                        </p>
                    </div>

                    {/* 2-Column Comparison Breakdown */}
                    <div className="grid md:grid-cols-2 gap-6 sm:gap-8 items-stretch relative z-10 max-w-5xl mx-auto mb-8 sm:mb-10">
                        
                        {/* What Big SaaS Does */}
                        <div className="bg-slate-900/40 rounded-2xl sm:rounded-3xl p-5 sm:p-8 border border-rose-500/20 flex flex-col justify-between">
                            <div>
                                <div className="inline-block px-3 py-1 rounded-full bg-rose-500/10 text-rose-400 text-xs font-bold uppercase mb-4 border border-rose-500/20">
                                    Typical Software (Shopify, Toast, GoHighLevel)
                                </div>
                                <h3 className="text-lg sm:text-xl font-bold text-white mb-3 sm:mb-4">They Own Your Data</h3>
                                <ul className="space-y-3 sm:space-y-3.5 text-xs sm:text-sm text-slate-300">
                                    <li className="flex items-start gap-2.5 sm:gap-3">
                                        <span className="text-rose-400 font-bold shrink-0">✕</span>
                                        <span><strong>They hold your customer list hostage:</strong> Stop paying your $100+/mo subscription and you lose access to your records.</span>
                                    </li>
                                    <li className="flex items-start gap-2.5 sm:gap-3">
                                        <span className="text-rose-400 font-bold shrink-0">✕</span>
                                        <span><strong>Third parties see your revenue:</strong> Their employees, servers, and advertisers scan your sales numbers.</span>
                                    </li>
                                    <li className="flex items-start gap-2.5 sm:gap-3">
                                        <span className="text-rose-400 font-bold shrink-0">✕</span>
                                        <span><strong>Used to train AI:</strong> Your customer notes and store data get fed into outside algorithms.</span>
                                    </li>
                                </ul>
                            </div>
                            <div className="mt-5 sm:mt-6 pt-3 sm:pt-4 border-t border-rose-500/20 text-xs text-rose-300 font-medium">
                                Result: You are constantly renting your own business data.
                            </div>
                        </div>

                        {/* What Business Core OS Does */}
                        <div className="bg-slate-900/70 rounded-2xl sm:rounded-3xl p-5 sm:p-8 border border-emerald-500/30 flex flex-col justify-between shadow-[0_0_30px_rgba(16,185,129,0.1)]">
                            <div>
                                <div className="inline-block px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-400 text-xs font-bold uppercase mb-4 border border-emerald-500/30">
                                    Business Core OS Guarantee
                                </div>
                                <h3 className="text-lg sm:text-xl font-bold text-white mb-3 sm:mb-4">You Own 100% of the Vault</h3>
                                <ul className="space-y-3 sm:space-y-3.5 text-xs sm:text-sm text-slate-300">
                                    <li className="flex items-start gap-2.5 sm:gap-3">
                                        <span className="text-emerald-400 font-bold shrink-0">✓</span>
                                        <span><strong>I have zero access:</strong> Once deployed, I cannot see your customer lists, sales amounts, or card transactions.</span>
                                    </li>
                                    <li className="flex items-start gap-2.5 sm:gap-3">
                                        <span className="text-emerald-400 font-bold shrink-0">✓</span>
                                        <span><strong>You hold the master keys:</strong> Your database belongs to you. You can export, backup, or inspect every line anytime.</span>
                                    </li>
                                    <li className="flex items-start gap-2.5 sm:gap-3">
                                        <span className="text-emerald-400 font-bold shrink-0">✓</span>
                                        <span><strong>Never held hostage:</strong> Even if you never speak to me again, your system and data remain active forever.</span>
                                    </li>
                                </ul>
                            </div>
                            <div className="mt-5 sm:mt-6 pt-3 sm:pt-4 border-t border-emerald-500/20 text-xs text-emerald-300 font-medium">
                                Result: Total peace of mind and sovereign business ownership.
                            </div>
                        </div>

                    </div>

                    {/* 3 Pillar Summary Cards */}
                    <div className="grid sm:grid-cols-3 gap-4 sm:gap-6 max-w-5xl mx-auto relative z-10">
                        <div className="bg-slate-950/70 p-5 sm:p-6 rounded-2xl border border-white/10 flex flex-col items-center text-center">
                            <div className="w-10 sm:w-12 h-10 sm:h-12 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center mb-3 sm:mb-4 border border-emerald-500/20">
                                <EyeOff className="w-5 sm:w-6 h-5 sm:h-6" />
                            </div>
                            <h4 className="font-bold text-white text-sm sm:text-base mb-1">Zero Provider Peeking</h4>
                            <p className="text-xs text-slate-400 leading-relaxed">
                                No backdoors, no snooping. Your customer database is locked to your private admin account alone.
                            </p>
                        </div>

                        <div className="bg-slate-950/70 p-5 sm:p-6 rounded-2xl border border-white/10 flex flex-col items-center text-center">
                            <div className="w-10 sm:w-12 h-10 sm:h-12 rounded-xl bg-blue-500/10 text-blue-400 flex items-center justify-center mb-3 sm:mb-4 border border-blue-500/20">
                                <Key className="w-5 sm:w-6 h-5 sm:h-6" />
                            </div>
                            <h4 className="font-bold text-white text-sm sm:text-base mb-1">You Own The Keys</h4>
                            <p className="text-xs text-slate-400 leading-relaxed">
                                Direct ownership of your database and storage. You are the sole root administrator.
                            </p>
                        </div>

                        <div className="bg-slate-950/70 p-5 sm:p-6 rounded-2xl border border-white/10 flex flex-col items-center text-center">
                            <div className="w-10 sm:w-12 h-10 sm:h-12 rounded-xl bg-purple-500/10 text-purple-400 flex items-center justify-center mb-3 sm:mb-4 border border-purple-500/20">
                                <Database className="w-5 sm:w-6 h-5 sm:h-6" />
                            </div>
                            <h4 className="font-bold text-white text-sm sm:text-base mb-1">Export Anytime</h4>
                            <p className="text-xs text-slate-400 leading-relaxed">
                                Download all your client records, bookings, and receipts in 1 click. Zero lock-in, ever.
                            </p>
                        </div>
                    </div>
                </section>

                {/* Core Modular Capabilities - Brief & To The Point */}
                <section id="modular-features-section" className="space-y-8 sm:space-y-10 relative">
                    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-primary-500/10 blur-[130px] rounded-full z-0 pointer-events-none"></div>

                    <div className="text-center max-w-3xl mx-auto relative z-10">
                        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-primary-500/10 text-primary-400 text-xs sm:text-sm font-bold uppercase tracking-wider mb-3 border border-primary-500/30">
                            <Sparkles className="w-4 h-4 text-primary-400" />
                            Modular Operational Capabilities
                        </div>
                        <h2 className="text-3xl sm:text-4xl md:text-5xl font-extrabold text-white tracking-tight">
                            Pick Only What You Need. <br className="hidden sm:inline" />
                            <span className="gradient-text">Zero SaaS Subscriptions.</span>
                        </h2>
                        <p className="text-sm sm:text-base text-surface-300 mt-3 leading-relaxed max-w-2xl mx-auto">
                            Every single capability is structured as a modular operational component directly linked to your business. Deploy only the modules you need, with turnkey code deployment directly to your domain.
                        </p>
                    </div>

                    {/* Sleek, Fast Capabilities Grid */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 max-w-6xl mx-auto relative z-10">
                        <div className="bg-surface-900/60 border border-surface-800 rounded-2xl p-5 flex flex-col justify-between hover:border-surface-700 transition-all">
                            <div>
                                <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-400 flex items-center justify-center mb-3 border border-amber-500/20">
                                    <CreditCard className="w-5 h-5" />
                                </div>
                                <h3 className="text-base font-bold text-white mb-1">Point of Sale (POS)</h3>
                                <p className="text-xs text-surface-400 leading-relaxed">
                                    Hardware-free Tap to Pay on Phone (iOS/Android), barcode lookup, Square/Stripe checkout, and instant digital receipts.
                                </p>
                            </div>
                            <div className="pt-3 mt-3 border-t border-surface-800/80 flex items-center justify-between text-[11px]">
                                <span className="text-primary-400 font-mono font-semibold">In-Store Register</span>
                                <button type="button" onClick={() => navigate('/platform/module/bcos-pos')} className="text-surface-400 hover:text-white flex items-center gap-1 cursor-pointer">
                                    Details <ArrowRight className="w-3 h-3" />
                                </button>
                            </div>
                        </div>

                        <div className="bg-surface-900/60 border border-surface-800 rounded-2xl p-5 flex flex-col justify-between hover:border-surface-700 transition-all">
                            <div>
                                <div className="w-10 h-10 rounded-xl bg-blue-500/10 text-blue-400 flex items-center justify-center mb-3 border border-blue-500/20">
                                    <Package className="w-5 h-5" />
                                </div>
                                <h3 className="text-base font-bold text-white mb-1">Smart Inventory</h3>
                                <p className="text-xs text-surface-400 leading-relaxed">
                                    Real-time stock tracking, custom barcode generator & scanner, low-inventory alerts, and multi-location sync.
                                </p>
                            </div>
                            <div className="pt-3 mt-3 border-t border-surface-800/80 flex items-center justify-between text-[11px]">
                                <span className="text-blue-400 font-mono font-semibold">Live Stock Control</span>
                                <button type="button" onClick={() => navigate('/platform/module/bcos-inventory')} className="text-surface-400 hover:text-white flex items-center gap-1 cursor-pointer">
                                    Details <ArrowRight className="w-3 h-3" />
                                </button>
                            </div>
                        </div>

                        <div className="bg-surface-900/60 border border-surface-800 rounded-2xl p-5 flex flex-col justify-between hover:border-surface-700 transition-all">
                            <div>
                                <div className="w-10 h-10 rounded-xl bg-purple-500/10 text-purple-400 flex items-center justify-center mb-3 border border-purple-500/20">
                                    <Receipt className="w-5 h-5" />
                                </div>
                                <h3 className="text-base font-bold text-white mb-1">Subscriptions & Recurring Revenue</h3>
                                <p className="text-xs text-surface-400 leading-relaxed">
                                    Tiered memberships, paywalled media streaming, omnichannel digital gift cards, and automated invoicing suite.
                                </p>
                            </div>
                            <div className="pt-3 mt-3 border-t border-surface-800/80 flex items-center justify-between text-[11px]">
                                <span className="text-purple-400 font-mono font-semibold">Recurring Revenue</span>
                                <button type="button" onClick={() => navigate('/platform/module/bcos-subscriptions')} className="text-surface-400 hover:text-white flex items-center gap-1 cursor-pointer">
                                    Details <ArrowRight className="w-3 h-3" />
                                </button>
                            </div>
                        </div>

                        <div className="bg-surface-900/60 border border-surface-800 rounded-2xl p-5 flex flex-col justify-between hover:border-surface-700 transition-all">
                            <div>
                                <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center mb-3 border border-emerald-500/20">
                                    <Users className="w-5 h-5" />
                                </div>
                                <h3 className="text-base font-bold text-white mb-1">CRM & Client Retention</h3>
                                <p className="text-xs text-surface-400 leading-relaxed">
                                    Customer directory, self-service client portal (/portal), 1-click follow-up tracking, and smart NFC digital cards.
                                </p>
                            </div>
                            <div className="pt-3 mt-3 border-t border-surface-800/80 flex items-center justify-between text-[11px]">
                                <span className="text-emerald-400 font-mono font-semibold">Client Directory</span>
                                <button type="button" onClick={() => navigate('/platform/module/bcos-crm')} className="text-surface-400 hover:text-white flex items-center gap-1 cursor-pointer">
                                    Details <ArrowRight className="w-3 h-3" />
                                </button>
                            </div>
                        </div>

                        <div className="bg-surface-900/60 border border-surface-800 rounded-2xl p-5 flex flex-col justify-between hover:border-surface-700 transition-all">
                            <div>
                                <div className="w-10 h-10 rounded-xl bg-orange-500/10 text-orange-400 flex items-center justify-center mb-3 border border-orange-500/20">
                                    <Clock className="w-5 h-5" />
                                </div>
                                <h3 className="text-base font-bold text-white mb-1">Timeclock & Payroll</h3>
                                <p className="text-xs text-surface-400 leading-relaxed">
                                    PIN-based staff clock-in/out, live shift tracking, meal break enforcement, and hourly CSV payroll exports.
                                </p>
                            </div>
                            <div className="pt-3 mt-3 border-t border-surface-800/80 flex items-center justify-between text-[11px]">
                                <span className="text-orange-400 font-mono font-semibold">Staff Management</span>
                                <button type="button" onClick={() => navigate('/platform/module/bcos-timeclock')} className="text-surface-400 hover:text-white flex items-center gap-1 cursor-pointer">
                                    Details <ArrowRight className="w-3 h-3" />
                                </button>
                            </div>
                        </div>

                        <div className="bg-surface-900/60 border border-surface-800 rounded-2xl p-5 flex flex-col justify-between hover:border-surface-700 transition-all">
                            <div>
                                <div className="w-10 h-10 rounded-xl bg-cyan-500/10 text-cyan-400 flex items-center justify-center mb-3 border border-cyan-500/20">
                                    <QrCode className="w-5 h-5" />
                                </div>
                                <h3 className="text-base font-bold text-white mb-1">Booking & Event Management</h3>
                                <p className="text-xs text-surface-400 leading-relaxed">
                                    2-way Google Calendar booking, ticketed event registrations with QR passes, and mobile door ticket scanner.
                                </p>
                            </div>
                            <div className="pt-3 mt-3 border-t border-surface-800/80 flex items-center justify-between text-[11px]">
                                <span className="text-cyan-400 font-mono font-semibold">Access & Calendar</span>
                                <button type="button" onClick={() => navigate('/platform/module/bcos-booking')} className="text-surface-400 hover:text-white flex items-center gap-1 cursor-pointer">
                                    Details <ArrowRight className="w-3 h-3" />
                                </button>
                            </div>
                        </div>

                        <div className="bg-surface-900/60 border border-surface-800 rounded-2xl p-5 flex flex-col justify-between hover:border-surface-700 transition-all">
                            <div>
                                <div className="w-10 h-10 rounded-xl bg-indigo-500/10 text-indigo-400 flex items-center justify-center mb-3 border border-indigo-500/20">
                                    <Truck className="w-5 h-5" />
                                </div>
                                <h3 className="text-base font-bold text-white mb-1">Driver Dispatch & Delivery</h3>
                                <p className="text-xs text-surface-400 leading-relaxed">
                                    Turnkey mobile driver app (/driver), GPS navigation, photo proof-of-delivery, live customer tracking map, and Shippo.
                                </p>
                            </div>
                            <div className="pt-3 mt-3 border-t border-surface-800/80 flex items-center justify-between text-[11px]">
                                <span className="text-indigo-400 font-mono font-semibold">Logistics Fleet</span>
                                <button type="button" onClick={() => navigate('/platform/module/bcos-dispatch')} className="text-surface-400 hover:text-white flex items-center gap-1 cursor-pointer">
                                    Details <ArrowRight className="w-3 h-3" />
                                </button>
                            </div>
                        </div>

                        <div className="bg-surface-900/60 border border-surface-800 rounded-2xl p-5 flex flex-col justify-between hover:border-surface-700 transition-all">
                            <div>
                                <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center mb-3 border border-emerald-500/20">
                                    <Database className="w-5 h-5" />
                                </div>
                                <h3 className="text-base font-bold text-white mb-1">Sovereign Cloud Data Infrastructure</h3>
                                <p className="text-xs text-surface-400 leading-relaxed">
                                    Dedicated Google Firebase Firestore, Auth, and Storage infrastructure owned 100% by you, with domain DNS routing & SSL.
                                </p>
                            </div>
                            <div className="pt-3 mt-3 border-t border-surface-800/80 flex items-center justify-between text-[11px]">
                                <span className="text-emerald-400 font-mono font-semibold">100% Private Root Vault</span>
                                <button type="button" onClick={() => navigate('/platform/module/bcos-cloud-infra')} className="text-surface-400 hover:text-white flex items-center gap-1 cursor-pointer">
                                    Details <ArrowRight className="w-3 h-3" />
                                </button>
                            </div>
                        </div>
                    </div>

                    {/* Direct Implementation Invoice Request Call-to-Action */}
                    <div className="relative z-20 glass-panel rounded-2xl sm:rounded-3xl p-6 sm:p-8 border border-primary-500/30 max-w-4xl mx-auto bg-surface-950/90 text-center shadow-[0_0_40px_rgba(245,158,11,0.08)]">
                        <h3 className="text-xl sm:text-2xl font-bold text-white mb-2">
                            Ready to Commission Your In-House OS?
                        </h3>
                        <p className="text-xs sm:text-sm text-surface-300 max-w-xl mx-auto mb-6">
                            Tell us what capabilities your business needs. We will review your workflow and issue an official, itemized implementation invoice.
                        </p>

                        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
                            <button
                                type="button"
                                onClick={() => openRequestInvoiceModal()}
                                className="w-full sm:w-auto px-8 py-3.5 bg-primary-500 hover:bg-primary-400 text-black font-extrabold rounded-xl transition-all shadow-[0_0_25px_rgba(245,158,11,0.25)] flex items-center justify-center gap-2 text-sm sm:text-base cursor-pointer border-none"
                            >
                                Request Implementation Invoice
                                <ArrowRight className="w-4 h-4" />
                            </button>
                            <button
                                type="button"
                                onClick={() => openBookingModal('Business Core OS Demo', 'Interested in a live walkthrough & architecture strategy demo of Business Core OS')}
                                className="w-full sm:w-auto px-6 py-3.5 bg-surface-800 hover:bg-surface-700 text-white font-bold rounded-xl transition-all border border-surface-700 text-sm flex items-center justify-center cursor-pointer"
                            >
                                Book Strategy Demo
                            </button>
                        </div>

                        <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-[11px] text-surface-400">
                            <span className="text-emerald-400 font-semibold">✓ 100% In-House Private Data Vault</span>
                            <span>•</span>
                            <span>Zero Monthly Software Fees</span>
                            <span>•</span>
                            <span className="text-amber-400 font-semibold">Official Itemized Invoice</span>
                        </div>
                    </div>
                </section>

                {/* Use Cases Integration */}
                <section className="space-y-8 sm:space-y-12">
                    <div className="glass-panel rounded-2xl sm:rounded-[3rem] p-4 sm:p-8 md:p-12 border-l-4 border-sky-500">
                        <h2 className="text-2xl sm:text-3xl font-bold mb-3 sm:mb-4 text-white text-center">Tailored to Your Industry</h2>
                        <p className="text-surface-300 mb-6 text-center text-sm sm:text-base md:text-lg max-w-3xl mx-auto">Whether you run a local retail shop, a bustling restaurant, or a growing service business, Business Core OS comes pre-configured with the specific tools you need to succeed.</p>
                        
                        <div className="flex flex-wrap justify-center gap-2 sm:gap-4 mb-8 sm:mb-10">
                            <span className="px-3.5 sm:px-5 py-1.5 sm:py-3 bg-sky-500/20 text-sky-300 rounded-full font-bold text-xs sm:text-sm">Local Retailers</span>
                            <span className="px-3.5 sm:px-5 py-1.5 sm:py-3 bg-sky-500/20 text-sky-300 rounded-full font-bold text-xs sm:text-sm">Restaurants & Cafés</span>
                            <span className="px-3.5 sm:px-5 py-1.5 sm:py-3 bg-sky-500/20 text-sky-300 rounded-full font-bold text-xs sm:text-sm">Service Businesses</span>
                            <span className="px-3.5 sm:px-5 py-1.5 sm:py-3 bg-sky-500/20 text-sky-300 rounded-full font-bold text-xs sm:text-sm">Direct-to-Consumer & Creators</span>
                            <span className="px-3.5 sm:px-5 py-1.5 sm:py-3 bg-sky-500/20 text-sky-300 rounded-full font-bold text-xs sm:text-sm">Nonprofits</span>
                            <span className="px-3.5 sm:px-5 py-1.5 sm:py-3 bg-sky-500/20 text-sky-300 rounded-full font-bold text-xs sm:text-sm">Independent Transportation</span>
                        </div>
                        
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
                            {industries.map((industry, index) => (
                                <div key={index} className="glass-card rounded-xl sm:rounded-2xl p-4 sm:p-6 transition-all hover:scale-[1.02] border border-surface-700/50">
                                    <h2 className={`text-lg sm:text-xl font-bold mb-3 sm:mb-4 ${industry.color} flex items-center gap-2`}>{industry.title}</h2>
                                    {industry.content}
                                </div>
                            ))}
                        </div>
                    </div>
                </section>

                {/* Ownership & Custom Inquiry Section */}
                <section id="inquiry-section" className="relative pt-6 sm:pt-12">
                    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[500px] bg-emerald-500/10 blur-[120px] rounded-full z-0 pointer-events-none"></div>
                    
                    <div className="relative z-10 glass-panel rounded-2xl sm:rounded-[3rem] p-5 sm:p-8 md:p-16 border border-surface-700/50 text-center max-w-4xl mx-auto">
                        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-500/10 text-emerald-400 text-xs font-bold uppercase tracking-wider mb-4 sm:mb-6 border border-emerald-500/20">
                            <CheckCircle2 className="w-4 h-4" /> Tailored Implementation
                        </div>
                        <h2 className="text-2xl sm:text-4xl md:text-5xl font-extrabold mb-4 sm:mb-6 text-white">
                            No Subscription to Own Your System
                        </h2>
                        <p className="text-base sm:text-xl text-surface-300 max-w-2xl mx-auto mb-6 sm:mb-8 leading-relaxed">
                            Stop paying endless monthly app fees. You own the foundation outright, and maintenance is 100% optional. Tell us which modules and features your business needs on our custom inquiry form, and we will configure a tailored setup just for you.
                        </p>

                        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-4">
                            <button
                                type="button"
                                onClick={() => openRequestInvoiceModal()}
                                className="w-full sm:w-auto py-3.5 sm:py-4 px-6 sm:px-10 rounded-full bg-emerald-500 hover:bg-emerald-400 text-surface-950 font-bold text-base sm:text-lg transition-all shadow-[0_0_30px_rgba(16,185,129,0.3)] flex items-center justify-center gap-2 cursor-pointer border-none"
                            >
                                Request Implementation Invoice →
                            </button>
                            <button
                                type="button"
                                onClick={() => openBookingModal('Business Core OS Demo', 'Interested in a live walkthrough & architecture strategy demo of Business Core OS')}
                                className="w-full sm:w-auto py-3.5 sm:py-4 px-6 sm:px-10 rounded-full bg-surface-800 hover:bg-surface-700 text-white font-bold text-base sm:text-lg transition-all border border-surface-700 cursor-pointer"
                            >
                                Book a Demo
                            </button>
                        </div>
                    </div>
                </section>

                {/* CTA */}
                <section id="bottom-cta" className="text-center pb-16 sm:pb-20 pt-8 sm:pt-12">
                    <h2 className="text-2xl sm:text-3xl font-bold mb-4 sm:mb-6">Ready to take control of your business?</h2>
                    
                    <div className="flex flex-col items-center gap-2 mb-8 sm:mb-10">
                        <div className="flex flex-col sm:flex-row flex-wrap justify-center gap-4 sm:gap-6 w-full max-w-xl mx-auto">
                            <div className="flex flex-col items-center gap-1.5 w-full sm:w-auto">
                                <button 
                                    type="button"
                                    onClick={() => openBookingModal('Business Core OS Demo', 'Interested in a live walkthrough & architecture strategy demo of Business Core OS')} 
                                    className="w-full sm:w-auto bg-blue-600 text-white hover:bg-blue-500 font-bold py-3.5 sm:py-4 px-8 sm:px-10 rounded-full text-base sm:text-lg transition-all shadow-[0_0_30px_rgba(59,130,246,0.4)] cursor-pointer border-none"
                                >
                                    Book a Demo
                                </button>
                                <span className="text-xs sm:text-sm text-blue-400 font-semibold">Live 1-on-1 Strategy Walkthrough</span>
                            </div>

                            <div className="flex flex-col items-center justify-start gap-1.5 w-full sm:w-auto">
                                <button 
                                    type="button"
                                    onClick={() => openRequestInvoiceModal()} 
                                    className="w-full sm:w-auto bg-emerald-600 text-white hover:bg-emerald-500 font-bold py-3.5 sm:py-4 px-8 sm:px-10 rounded-full text-base sm:text-lg transition-all shadow-[0_0_30px_rgba(16,185,129,0.4)] cursor-pointer border-none"
                                >
                                    Request Implementation Invoice
                                </button>
                                <span className="text-xs text-surface-400">Tailored scope & direct invoice</span>
                            </div>
                        </div>
                    </div>

                    <div className="mt-6 sm:mt-8 border-t border-surface-800 pt-6 sm:pt-8 max-w-2xl mx-auto px-2">
                        <p className="text-surface-400 text-sm mb-3 sm:mb-4">Not sure if this is for you?</p>
                        <button onClick={() => navigate('/faq')} className="inline-flex items-center gap-2 text-emerald-400 hover:text-emerald-300 font-bold px-4 sm:px-6 py-2.5 sm:py-3 rounded-full border border-emerald-500/30 bg-emerald-500/10 transition-all hover:bg-emerald-500/20 text-xs sm:text-sm text-center">
                            Read Everything You Need to Know Before Getting Started →
                        </button>
                    </div>
                </section>

            </div>
        </div>
    );
}
