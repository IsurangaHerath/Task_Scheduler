import { useState, useEffect, useRef } from 'react';
import { Calendar, Clock, Tag, Bell, Save } from 'lucide-react';
import { useTasks } from '../../context/TaskContext';
import { format } from 'date-fns';
import { Dialog, DialogContent, DialogClose } from '../ui/Dialog';
import Button from '../ui/Button';
import Switch from '../ui/Switch';
import TagInput from './TagInput';
import SubtaskEditor from './SubtaskEditor';
import RecurrencePicker from './RecurrencePicker';

/**
 * TaskModal Component
 * 
 * Modal dialog for creating and editing tasks.
 * Provides form validation and handles task submission to the backend.
 * 
 * @param {boolean} isOpen - Controls modal visibility
 * @param {function} onClose - Callback to close the modal
 * @param {object} task - Optional task object for edit mode
 * @param {Date} defaultDate - Optional due date for a new task
 * @param {object} defaults - Optional prefill for a new task (title, time, priority, tags, recurrence)
 */
// Due dates are 'YYYY-MM-DD' (or legacy ISO strings); take the calendar date without timezone shifts
const toDateInput = (value) =>
    typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value) ? value.slice(0, 10) : format(new Date(value), 'yyyy-MM-dd');

const TaskModal = ({ isOpen, onClose, task = null, defaultDate = null, defaults = null }) => {
    const { createTask, updateTask } = useTasks();
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [formErrors, setFormErrors] = useState({});
    const titleRef = useRef(null);
    
    // Form state with default values
    const [formData, setFormData] = useState({
        title: '',
        description: '',
        dueDate: format(new Date(), 'yyyy-MM-dd'),
        time: '09:00',
        priority: 'medium',
        category: 'general',
        reminderEnabled: true,
        tags: [],
        subtasks: [],
        recurrence: null
    });

    // Determine if we're in edit mode or create mode
    const isEditMode = task !== null;

    // Reset form when modal opens/closes or task changes
    useEffect(() => {
        if (isOpen) {
            if (task) {
                // Populate form with existing task data for editing
                setFormData({
                    title: task.title || '',
                    description: task.description || '',
                    dueDate: toDateInput(task.dueDate),
                    time: task.time || '09:00',
                    priority: task.priority || 'medium',
                    category: task.category || 'general',
                    reminderEnabled: task.reminderEnabled ?? true,
                    tags: task.tags || [],
                    subtasks: (task.subtasks || []).map(({ id, title, done }) => ({ id, title, done })),
                    recurrence: task.recurrence || null
                });
            } else {
                // Reset to defaults for new task (optionally pre-filled date, e.g. from the calendar)
                setFormData({
                    title: '',
                    description: '',
                    dueDate: format(defaultDate || new Date(), 'yyyy-MM-dd'),
                    time: '09:00',
                    priority: 'medium',
                    category: 'general',
                    reminderEnabled: true,
                    tags: defaults?.tags || [],
                    subtasks: [],
                    recurrence: defaults?.recurrence || null,
                    ...(defaults?.title ? { title: defaults.title } : {}),
                    ...(defaults?.time ? { time: defaults.time } : {}),
                    ...(defaults?.priority ? { priority: defaults.priority } : {})
                });
            }
            setFormErrors({});
        }
    }, [task, isOpen, defaultDate, defaults]);

    // Validate form fields before submission
    const validateForm = () => {
        const newErrors = {};

        if (!formData.title.trim()) {
            newErrors.title = 'Title is required';
        }

        if (!formData.dueDate) {
            newErrors.dueDate = 'Due date is required';
        }

        setFormErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    // Handle form submission
    const handleSubmit = async (e) => {
        e.preventDefault();

        if (!validateForm()) return;

        setIsSubmitting(true);

        try {
            const taskPayload = {
                ...formData,
                subtasks: formData.subtasks.filter((s) => s.title.trim())
            };

            let result;
            if (isEditMode) {
                result = await updateTask(task._id, taskPayload);
            } else {
                result = await createTask(taskPayload);
            }

            if (result.success) {
                onClose();
            }
        } finally {
            setIsSubmitting(false);
        }
    };

    // Handle input field changes
    const handleInputChange = (e) => {
        const { name, value, type, checked } = e.target;
        setFormData(prev => ({
            ...prev,
            [name]: type === 'checkbox' ? checked : value
        }));
        
        // Clear error for this field if it exists
        if (formErrors[name]) {
            setFormErrors(prev => ({ ...prev, [name]: '' }));
        }
    };

    const title = isEditMode ? 'Edit Task' : 'Create New Task';

    return (
        <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
            <DialogContent
                title={title}
                description={isEditMode ? 'Update the details of this task.' : 'Add a task with a due date and optional reminder.'}
                hideDescription
                className="max-w-xl"
                onOpenAutoFocus={(event) => {
                    // Start typing in the title instead of landing on the close button
                    event.preventDefault();
                    titleRef.current?.focus();
                }}
            >
                    {/* Task Form */}
                    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
                        {/* Title Input */}
                        <div>
                            <label htmlFor="title" className="label">
                                Task Title *
                            </label>
                            <input
                                type="text"
                                id="title"
                                name="title"
                                value={formData.title}
                                onChange={handleInputChange}
                                placeholder="Enter task title"
                                className={`input ${formErrors.title ? 'input-error' : ''}`}
                                aria-invalid={!!formErrors.title}
                                aria-describedby={formErrors.title ? 'title-error' : undefined}
                                required
                                ref={titleRef}
                            />
                            {formErrors.title && (
                                <p id="title-error" role="alert" className="text-status-error text-sm mt-1">{formErrors.title}</p>
                            )}
                        </div>

                        {/* Description Textarea */}
                        <div>
                            <label htmlFor="description" className="label">
                                Description
                            </label>
                            <textarea
                                id="description"
                                name="description"
                                value={formData.description}
                                onChange={handleInputChange}
                                placeholder="Add a description (optional)"
                                rows={3}
                                className="input resize-none"
                            />
                        </div>

                        {/* Date and Time Row */}
                        <div className="grid grid-cols-2 gap-4">
                            {/* Due Date */}
                            <div>
                                <label htmlFor="dueDate" className="label">
                                    <Calendar className="w-4 h-4 inline mr-1" aria-hidden="true" />
                                    Due Date *
                                </label>
                                <input
                                    type="date"
                                    id="dueDate"
                                    name="dueDate"
                                    value={formData.dueDate}
                                    onChange={handleInputChange}
                                    className={`input ${formErrors.dueDate ? 'input-error' : ''}`}
                                    aria-invalid={!!formErrors.dueDate}
                                    aria-describedby={formErrors.dueDate ? 'dueDate-error' : undefined}
                                    required
                                />
                                {formErrors.dueDate && (
                                    <p id="dueDate-error" role="alert" className="text-status-error text-sm mt-1">{formErrors.dueDate}</p>
                                )}
                            </div>

                            {/* Time */}
                            <div>
                                <label htmlFor="time" className="label">
                                    <Clock className="w-4 h-4 inline mr-1" aria-hidden="true" />
                                    Time
                                </label>
                                <input
                                    type="time"
                                    id="time"
                                    name="time"
                                    value={formData.time}
                                    onChange={handleInputChange}
                                    className="input"
                                />
                            </div>
                        </div>

                        {/* Priority and Category Row */}
                        <div className="grid grid-cols-2 gap-4">
                            {/* Priority Select */}
                            <div>
                                <label htmlFor="priority" className="label">
                                    Priority
                                </label>
                                <select
                                    id="priority"
                                    name="priority"
                                    value={formData.priority}
                                    onChange={handleInputChange}
                                    className="input"
                                >
                                    <option value="low">Low</option>
                                    <option value="medium">Medium</option>
                                    <option value="high">High</option>
                                </select>
                            </div>

                            {/* Category Input */}
                            <div>
                                <label htmlFor="category" className="label">
                                    <Tag className="w-4 h-4 inline mr-1" aria-hidden="true" />
                                    Category
                                </label>
                                <input
                                    type="text"
                                    id="category"
                                    name="category"
                                    value={formData.category}
                                    onChange={handleInputChange}
                                    placeholder="e.g., Work, Personal"
                                    className="input"
                                />
                            </div>
                        </div>

                        <TagInput
                            value={formData.tags}
                            onChange={(tags) => setFormData((prev) => ({ ...prev, tags }))}
                        />

                        <SubtaskEditor
                            value={formData.subtasks}
                            onChange={(subtasks) => setFormData((prev) => ({ ...prev, subtasks }))}
                        />

                        <RecurrencePicker
                            value={formData.recurrence}
                            dueDate={formData.dueDate}
                            onChange={(recurrence) => setFormData((prev) => ({ ...prev, recurrence }))}
                        />

                        {/* Reminder Toggle */}
                        <div className="flex items-center justify-between gap-3 rounded-lg bg-background-muted px-4 py-3">
                            <label htmlFor="reminderEnabled" className="flex items-center gap-2 text-sm font-medium text-text-secondary">
                                <Bell className="w-4 h-4" aria-hidden="true" />
                                Remind me before it's due
                            </label>
                            <Switch
                                id="reminderEnabled"
                                checked={formData.reminderEnabled}
                                onCheckedChange={(checked) => setFormData(prev => ({ ...prev, reminderEnabled: checked }))}
                            />
                        </div>

                        {/* Form Actions */}
                        <div className="flex gap-3 pt-4">
                            <DialogClose asChild>
                                <Button variant="ghost" className="flex-1">Cancel</Button>
                            </DialogClose>
                            <Button type="submit" loading={isSubmitting} className="flex-1">
                                {!isSubmitting && <Save className="w-5 h-5" aria-hidden="true" />}
                                {isSubmitting ? 'Saving...' : isEditMode ? 'Update Task' : 'Create Task'}
                            </Button>
                        </div>
                    </form>
            </DialogContent>
        </Dialog>
    );
};

export default TaskModal;
