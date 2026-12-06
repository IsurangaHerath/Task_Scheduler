import { useState } from 'react';
import { motion } from 'framer-motion';
import {
    User,
    Mail,
    Lock,
    Bell,
    Moon,
    Sun,
    Trash2,
    Save,
    Eye,
    EyeOff,
    Globe
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import toast from 'react-hot-toast';
import Switch from '../components/ui/Switch';
import { detectTimeZone, listTimeZones } from '../utils/dates';

const timeZones = listTimeZones();
import { Tabs, TabsList, TabsTrigger, TabsContent } from '../components/ui/Tabs';
import { isValidPassword, PASSWORD_MESSAGE } from '../utils/password';

const Settings = () => {
    const { user, updateProfile, changePassword, updateSettings, deleteAccount, loading } = useAuth();
    const { theme, toggleTheme } = useTheme();

    // Profile form state
    const [profileData, setProfileData] = useState({
        name: user?.name || '',
        email: user?.email || '',
        timezone: user?.timezone || detectTimeZone()
    });

    // Password form state
    const [passwordData, setPasswordData] = useState({
        currentPassword: '',
        newPassword: '',
        confirmPassword: ''
    });

    // Settings state
    const [settings, setSettings] = useState({
        notifications: {
            email: user?.settings?.notifications?.email ?? true,
            browser: user?.settings?.notifications?.browser ?? true
        },
        reminderTime: user?.settings?.reminderTime || 15
    });

    const [showPasswords, setShowPasswords] = useState({
        current: false,
        new: false,
        confirm: false
    });

    const [activeTab, setActiveTab] = useState('profile');
    const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
    const [deletePassword, setDeletePassword] = useState('');

    const tabs = [
        { id: 'profile', label: 'Profile', icon: User },
        { id: 'security', label: 'Security', icon: Lock },
        { id: 'notifications', label: 'Notifications', icon: Bell },
        { id: 'appearance', label: 'Appearance', icon: theme === 'dark' ? Moon : Sun }
    ];

    const handleProfileSubmit = async (e) => {
        e.preventDefault();
        await updateProfile(profileData);
    };

    const handlePasswordSubmit = async (e) => {
        e.preventDefault();

        if (passwordData.newPassword !== passwordData.confirmPassword) {
            toast.error('New passwords do not match');
            return;
        }

        if (!isValidPassword(passwordData.newPassword)) {
            toast.error(PASSWORD_MESSAGE);
            return;
        }

        const result = await changePassword({
            currentPassword: passwordData.currentPassword,
            newPassword: passwordData.newPassword
        });

        if (result.success) {
            setPasswordData({
                currentPassword: '',
                newPassword: '',
                confirmPassword: ''
            });
        }
    };

    const handleSettingsSubmit = async (e) => {
        e.preventDefault();
        await updateSettings(settings);
    };

    const handleDeleteAccount = async () => {
        if (!deletePassword) return;

        const result = await deleteAccount(deletePassword);
        if (!result.success) {
            setDeletePassword('');
            setShowDeleteConfirm(false);
        }
    };

    return (
        <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="space-y-6 max-w-4xl mx-auto"
        >
            {/* Header */}
            <div>
                <h1 className="text-2xl font-bold text-text-primary">Settings</h1>
                <p className="text-text-secondary mt-1">
                    Manage your account settings and preferences
                </p>
            </div>

            <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
            <TabsList aria-label="Settings sections" className="border-b border-border-light pb-4">
                {tabs.map((tab) => (
                    <TabsTrigger key={tab.id} value={tab.id}>
                        <tab.icon className="w-4 h-4" aria-hidden="true" />
                        {tab.label}
                    </TabsTrigger>
                ))}
            </TabsList>

            {/* Profile Tab */}
            <TabsContent value="profile">
                <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="card"
                >
                    <h2 className="text-lg font-semibold text-text-primary mb-4">Profile Information</h2>
                    <form onSubmit={handleProfileSubmit} className="space-y-4">
                        <div>
                            <label htmlFor="name" className="label">
                                <User className="w-4 h-4 inline mr-1" />
                                Full Name
                            </label>
                            <input
                                type="text"
                                id="name"
                                value={profileData.name}
                                onChange={(e) => setProfileData({ ...profileData, name: e.target.value })}
                                className="input"
                            />
                        </div>

                        <div>
                            <label htmlFor="email" className="label">
                                <Mail className="w-4 h-4 inline mr-1" />
                                Email Address
                            </label>
                            <input
                                type="email"
                                id="email"
                                value={profileData.email}
                                onChange={(e) => setProfileData({ ...profileData, email: e.target.value })}
                                className="input"
                            />
                        </div>

                        <div>
                            <label htmlFor="timezone" className="label flex items-center gap-2">
                                <Globe className="w-4 h-4" aria-hidden="true" />
                                Time zone
                            </label>
                            <select
                                id="timezone"
                                value={profileData.timezone}
                                onChange={(e) => setProfileData({ ...profileData, timezone: e.target.value })}
                                className="input"
                                aria-describedby="timezone-help"
                            >
                                {/* Some browsers omit "UTC" from the list; always include the saved zone */}
                                {[...new Set([profileData.timezone, ...timeZones])].map((tz) => (
                                    <option key={tz} value={tz}>{tz.replace(/_/g, ' ')}</option>
                                ))}
                            </select>
                            <p id="timezone-help" className="mt-1 text-xs text-text-muted">
                                Used for "today" and reminder times. Detected: {detectTimeZone()}
                            </p>
                        </div>

                        <button
                            type="submit"
                            disabled={loading}
                            className="btn-primary flex items-center gap-2"
                        >
                            <Save className="w-4 h-4" />
                            Save Changes
                        </button>
                    </form>
                </motion.div>
            </TabsContent>

            {/* Security Tab */}
            <TabsContent value="security">
                <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="space-y-6"
                >
                    <div className="card">
                        <h2 className="text-lg font-semibold text-text-primary mb-4">Change Password</h2>
                        <form onSubmit={handlePasswordSubmit} className="space-y-4">
                            <div>
                                <label htmlFor="currentPassword" className="label">Current Password</label>
                                <div className="relative">
                                    <input
                                        type={showPasswords.current ? 'text' : 'password'}
                                        id="currentPassword"
                                        value={passwordData.currentPassword}
                                        onChange={(e) => setPasswordData({ ...passwordData, currentPassword: e.target.value })}
                                        className="input pr-10"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowPasswords({ ...showPasswords, current: !showPasswords.current })}
                                        className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted"
                                    >
                                        {showPasswords.current ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                    </button>
                                </div>
                            </div>

                            <div>
                                <label htmlFor="newPassword" className="label">New Password</label>
                                <div className="relative">
                                    <input
                                        type={showPasswords.new ? 'text' : 'password'}
                                        id="newPassword"
                                        value={passwordData.newPassword}
                                        onChange={(e) => setPasswordData({ ...passwordData, newPassword: e.target.value })}
                                        className="input pr-10"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowPasswords({ ...showPasswords, new: !showPasswords.new })}
                                        className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted"
                                    >
                                        {showPasswords.new ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                    </button>
                                </div>
                            </div>

                            <div>
                                <label htmlFor="confirmPassword" className="label">Confirm New Password</label>
                                <div className="relative">
                                    <input
                                        type={showPasswords.confirm ? 'text' : 'password'}
                                        id="confirmPassword"
                                        value={passwordData.confirmPassword}
                                        onChange={(e) => setPasswordData({ ...passwordData, confirmPassword: e.target.value })}
                                        className="input pr-10"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowPasswords({ ...showPasswords, confirm: !showPasswords.confirm })}
                                        className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted"
                                    >
                                        {showPasswords.confirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                    </button>
                                </div>
                                {passwordData.newPassword && passwordData.confirmPassword &&
                                    passwordData.newPassword !== passwordData.confirmPassword && (
                                        <p className="text-priority-high text-sm mt-1">Passwords do not match</p>
                                    )}
                            </div>

                            <button
                                type="submit"
                                disabled={loading || !passwordData.currentPassword || !passwordData.newPassword}
                                className="btn-primary flex items-center gap-2"
                            >
                                <Lock className="w-4 h-4" />
                                Update Password
                            </button>
                        </form>
                    </div>

                    {/* Danger Zone */}
                    <div className="card border-priority-high/30">
                        <h2 className="text-lg font-semibold text-priority-high mb-4">Danger Zone</h2>
                        <p className="text-text-secondary mb-4">
                            Once you delete your account, there is no going back. Please be certain.
                        </p>

                        {!showDeleteConfirm ? (
                            <button
                                onClick={() => setShowDeleteConfirm(true)}
                                className="btn-danger flex items-center gap-2"
                            >
                                <Trash2 className="w-4 h-4" />
                                Delete Account
                            </button>
                        ) : (
                            <div className="space-y-4">
                                <p className="text-text-primary font-medium">
                                    Please enter your password to confirm deletion:
                                </p>
                                <input
                                    type="password"
                                    value={deletePassword}
                                    onChange={(e) => setDeletePassword(e.target.value)}
                                    placeholder="Enter your password"
                                    className="input"
                                />
                                <div className="flex gap-2">
                                    <button
                                        onClick={handleDeleteAccount}
                                        disabled={!deletePassword || loading}
                                        className="btn-danger"
                                    >
                                        Confirm Delete
                                    </button>
                                    <button
                                        onClick={() => {
                                            setShowDeleteConfirm(false);
                                            setDeletePassword('');
                                        }}
                                        className="btn-ghost"
                                    >
                                        Cancel
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                </motion.div>
            </TabsContent>

            {/* Notifications Tab */}
            <TabsContent value="notifications">
                <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="card"
                >
                    <h2 className="text-lg font-semibold text-text-primary mb-4">Notification Preferences</h2>
                    <form onSubmit={handleSettingsSubmit} className="space-y-6">
                        <div className="flex items-center justify-between">
                            <div>
                                <p id="email-notifications-label" className="font-medium text-text-primary">Email Notifications</p>
                                <p className="text-sm text-text-muted">Receive task reminders via email</p>
                            </div>
                            <Switch
                                aria-labelledby="email-notifications-label"
                                checked={settings.notifications.email}
                                onCheckedChange={(checked) => setSettings({
                                    ...settings,
                                    notifications: { ...settings.notifications, email: checked }
                                })}
                            />
                        </div>

                        <div className="flex items-center justify-between">
                            <div>
                                <p id="browser-notifications-label" className="font-medium text-text-primary">Browser Notifications</p>
                                <p className="text-sm text-text-muted">Receive push notifications in browser</p>
                            </div>
                            <Switch
                                aria-labelledby="browser-notifications-label"
                                checked={settings.notifications.browser}
                                onCheckedChange={(checked) => setSettings({
                                    ...settings,
                                    notifications: { ...settings.notifications, browser: checked }
                                })}
                            />
                        </div>

                        <div>
                            <label htmlFor="reminderTime" className="label">Reminder Time (minutes before task)</label>
                            <select
                                id="reminderTime"
                                value={settings.reminderTime}
                                onChange={(e) => setSettings({ ...settings, reminderTime: parseInt(e.target.value) })}
                                className="input"
                            >
                                <option value={5}>5 minutes</option>
                                <option value={10}>10 minutes</option>
                                <option value={15}>15 minutes</option>
                                <option value={30}>30 minutes</option>
                                <option value={60}>1 hour</option>
                            </select>
                        </div>

                        <button
                            type="submit"
                            disabled={loading}
                            className="btn-primary flex items-center gap-2"
                        >
                            <Save className="w-4 h-4" />
                            Save Preferences
                        </button>
                    </form>
                </motion.div>
            </TabsContent>

            {/* Appearance Tab */}
            <TabsContent value="appearance">
                <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="card"
                >
                    <h2 className="text-lg font-semibold text-text-primary mb-4">Appearance</h2>
                    <div className="space-y-4">
                        <div className="flex items-center justify-between">
                            <div>
                                <p id="dark-mode-label" className="font-medium text-text-primary">Dark Mode</p>
                                <p className="text-sm text-text-muted">Toggle dark/light theme</p>
                            </div>
                            <Switch
                                aria-labelledby="dark-mode-label"
                                checked={theme === 'dark'}
                                onCheckedChange={toggleTheme}
                            />
                        </div>

                        <div className="grid grid-cols-2 gap-4 mt-6">
                            <button
                                type="button"
                                aria-pressed={theme === 'light'}
                                onClick={() => theme !== 'light' && toggleTheme()}
                                className={`p-4 rounded-xl border-2 text-left transition-all ${theme === 'light' ? 'border-primary-dark bg-primary-light/20' : 'border-border hover:border-text-muted'
                                    }`}
                            >
                                {/* Fixed light preview colours (independent of the active theme) */}
                                <div className="bg-[#FFFFFF] border border-[#D6E4DC] rounded-lg p-4 shadow-sm" aria-hidden="true">
                                    <div className="h-4 w-20 bg-[#D6E4DC] rounded mb-2"></div>
                                    <div className="h-3 w-32 bg-[#EEF6F1] rounded"></div>
                                </div>
                                <p className="text-center mt-2 font-medium text-text-primary">Light</p>
                            </button>

                            <button
                                type="button"
                                aria-pressed={theme === 'dark'}
                                onClick={() => theme !== 'dark' && toggleTheme()}
                                className={`p-4 rounded-xl border-2 text-left transition-all ${theme === 'dark' ? 'border-primary-dark bg-primary-light/20' : 'border-border hover:border-text-muted'
                                    }`}
                            >
                                {/* Fixed dark preview colours (independent of the active theme) */}
                                <div className="bg-[#161B22] border border-[#30363D] rounded-lg p-4 shadow-sm" aria-hidden="true">
                                    <div className="h-4 w-20 bg-[#30363D] rounded mb-2"></div>
                                    <div className="h-3 w-32 bg-[#1C2330] rounded"></div>
                                </div>
                                <p className="text-center mt-2 font-medium text-text-primary">Dark</p>
                            </button>
                        </div>
                    </div>
                </motion.div>
            </TabsContent>
            </Tabs>
        </motion.div>
    );
};

export default Settings;
