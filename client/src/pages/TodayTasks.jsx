import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Plus, Filter, CheckCircle2 } from 'lucide-react';
import { useTasks } from '../context/TaskContext';
import EmptyState from '../components/ui/EmptyState';
import { TaskListSkeleton } from '../components/ui/Skeleton';
import TaskCard from '../components/tasks/TaskCard';
import TaskModal from '../components/tasks/TaskModal';
import TaskFilters from '../components/tasks/TaskFilters';
import QuickAdd from '../components/tasks/QuickAdd';

const TodayTasks = () => {
    const { todayTasks, loading, fetchTodayTasks } = useTasks();
    const [showTaskModal, setShowTaskModal] = useState(false);
    const [showFilters, setShowFilters] = useState(false);
    const [filterPriority, setFilterPriority] = useState('all');
    const [editingTask, setEditingTask] = useState(null);

    useEffect(() => {
        fetchTodayTasks();
    }, [fetchTodayTasks]);

    // Filter tasks by priority
    const filteredTasks = todayTasks.filter(task => {
        if (filterPriority === 'all') return true;
        return task.priority === filterPriority;
    });

    // Separate pending and completed tasks
    const pendingTasks = filteredTasks.filter(task => task.status === 'pending');
    const completedTasks = filteredTasks.filter(task => task.status === 'completed');

    const handleEdit = (task) => {
        setEditingTask(task);
        setShowTaskModal(true);
    };

    const handleCloseModal = () => {
        setShowTaskModal(false);
        setEditingTask(null);
    };

    return (
        <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="space-y-6"
        >
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-text-primary">Today's Tasks</h1>
                    <p className="text-text-secondary mt-1">
                        {pendingTasks.length} pending, {completedTasks.length} completed
                    </p>
                </div>

                <div className="flex gap-2">
                    <button
                        onClick={() => setShowFilters(!showFilters)}
                        className={`btn-ghost flex items-center gap-2 ${showFilters ? 'bg-primary-light/30' : ''}`}
                    >
                        <Filter className="w-5 h-5" />
                        Filter
                    </button>
                    <button
                        onClick={() => setShowTaskModal(true)}
                        className="btn-primary flex items-center gap-2"
                    >
                        <Plus className="w-5 h-5" />
                        Add Task
                    </button>
                </div>
            </div>

            {/* Filters */}
            {showFilters && (
                <TaskFilters
                    filterPriority={filterPriority}
                    setFilterPriority={setFilterPriority}
                />
            )}

            <QuickAdd />

            {/* Tasks list */}
            {loading ? (
                <TaskListSkeleton />
            ) : filteredTasks.length === 0 ? (
                <EmptyState
                    className="card"
                    icon={CheckCircle2}
                    title={filterPriority !== 'all' ? `No ${filterPriority} priority tasks today` : 'Your day is clear'}
                    description={filterPriority !== 'all'
                        ? 'Try another priority filter, or add a new task.'
                        : 'Nothing is scheduled for today. Plan something or enjoy the free time.'}
                    action={
                        <button onClick={() => setShowTaskModal(true)} className="btn-primary">
                            <Plus className="w-4 h-4" aria-hidden="true" /> Add a task
                        </button>
                    }
                />
            ) : (
                <div className="space-y-6">
                    {/* Pending tasks */}
                    {pendingTasks.length > 0 && (
                        <div className="space-y-3">
                            <h2 className="text-lg font-semibold text-text-primary">
                                Pending ({pendingTasks.length})
                            </h2>
                            {pendingTasks.map(task => (
                                <TaskCard
                                    key={task._id}
                                    task={task}
                                    onEdit={handleEdit}
                                />
                            ))}
                        </div>
                    )}

                    {/* Completed tasks */}
                    {completedTasks.length > 0 && (
                        <div className="space-y-3">
                            <h2 className="text-lg font-semibold text-text-primary">
                                Completed ({completedTasks.length})
                            </h2>
                            {completedTasks.map(task => (
                                <TaskCard
                                    key={task._id}
                                    task={task}
                                    onEdit={handleEdit}
                                />
                            ))}
                        </div>
                    )}
                </div>
            )}

            {/* Task Modal */}
            {showTaskModal && (
                <TaskModal
                    isOpen={showTaskModal}
                    onClose={handleCloseModal}
                    task={editingTask}
                />
            )}
        </motion.div>
    );
};

export default TodayTasks;
