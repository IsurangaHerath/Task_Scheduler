import { useEffect, useMemo, useState } from 'react';
import { format } from 'date-fns';
import {
    DndContext,
    DragOverlay,
    KeyboardSensor,
    PointerSensor,
    closestCorners,
    useDroppable,
    useSensor,
    useSensors,
} from '@dnd-kit/core';
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Calendar, GripVertical, ListChecks, Plus, Repeat } from 'lucide-react';
import { useTasks } from '../context/TaskContext';
import TaskModal from '../components/tasks/TaskModal';
import QuickAdd from '../components/tasks/QuickAdd';
import { Tabs, TabsList, TabsTrigger } from '../components/ui/Tabs';
import { cn } from '../components/ui/cn';
import { parseDateOnly } from '../utils/dates';
import { describeRecurrence } from '../utils/recurrence';
import { tagColor } from '../utils/tags';

const GROUPINGS = {
    status: [
        { id: 'pending', title: 'To do', match: (t) => t.status === 'pending' },
        { id: 'completed', title: 'Done', match: (t) => t.status === 'completed' },
    ],
    priority: [
        { id: 'high', title: 'High priority', match: (t) => t.status === 'pending' && t.priority === 'high', dot: 'bg-priority-high' },
        { id: 'medium', title: 'Medium priority', match: (t) => t.status === 'pending' && t.priority === 'medium', dot: 'bg-priority-medium' },
        { id: 'low', title: 'Low priority', match: (t) => t.status === 'pending' && t.priority === 'low', dot: 'bg-priority-low' },
    ],
};

const PRIORITY_DOT = { high: 'bg-priority-high', medium: 'bg-priority-medium', low: 'bg-priority-low' };

const byOrder = (a, b) => a.order - b.order || String(a.dueDate).localeCompare(String(b.dueDate));

// Build { columnId: [taskId, ...] } from the task list
const buildColumns = (tasks, columns) =>
    Object.fromEntries(columns.map((c) => [c.id, tasks.filter(c.match).sort(byOrder).map((t) => t._id)]));

const CardBody = ({ task, dragging = false }) => {
    const subtasks = task.subtasks || [];
    const done = subtasks.filter((s) => s.done).length;
    return (
        <div className={cn('rounded-xl border border-border-light bg-background-card p-3 shadow-card', dragging && 'shadow-hover ring-2 ring-primary-dark')}>
            <div className="flex items-start gap-2">
                <span className={cn('w-2 h-2 mt-2 rounded-full shrink-0', PRIORITY_DOT[task.priority])} aria-hidden="true" />
                <p className={cn('flex-1 text-sm font-medium', task.status === 'completed' ? 'line-through text-text-muted' : 'text-text-primary')}>
                    {task.title}
                </p>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 pl-4 text-xs text-text-muted">
                <span className="flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                    {format(parseDateOnly(task.dueDate), 'MMM d')} · {task.time}
                </span>
                {task.recurrence && (
                    <span className="flex items-center gap-1" title={describeRecurrence(task.recurrence)}>
                        <Repeat className="w-3.5 h-3.5" aria-hidden="true" />
                        <span className="sr-only">{describeRecurrence(task.recurrence)}</span>
                    </span>
                )}
                {subtasks.length > 0 && (
                    <span className="flex items-center gap-1">
                        <ListChecks className="w-3.5 h-3.5" aria-hidden="true" />
                        {done}/{subtasks.length}
                    </span>
                )}
            </div>
            {task.tags?.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1 pl-4">
                    {task.tags.map((tag) => (
                        <span key={tag} className="badge-neutral gap-1 text-[11px]">
                            <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: tagColor(tag) }} aria-hidden="true" />
                            {tag}
                        </span>
                    ))}
                </div>
            )}
        </div>
    );
};

const SortableCard = ({ task, onOpen }) => {
    const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: task._id });
    return (
        <li
            ref={setNodeRef}
            style={{ transform: CSS.Transform.toString(transform), transition }}
            className={cn('group relative', isDragging && 'opacity-40')}
        >
            <button
                type="button"
                onClick={() => onOpen(task)}
                className="block w-full text-left rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-dark"
                aria-label={`Edit ${task.title}`}
            >
                <CardBody task={task} />
            </button>
            <button
                type="button"
                {...attributes}
                {...listeners}
                className="absolute top-2 right-2 p-1 rounded-md text-text-muted opacity-60 group-hover:opacity-100 hover:bg-background-muted cursor-grab active:cursor-grabbing touch-none"
                aria-label={`Move ${task.title}`}
            >
                <GripVertical className="w-4 h-4" />
            </button>
        </li>
    );
};

const Column = ({ column, taskIds, tasksById, onOpen, onAdd }) => {
    const { setNodeRef, isOver } = useDroppable({ id: column.id });
    return (
        <section
            aria-labelledby={`col-${column.id}`}
            className={cn('flex flex-col min-w-[17rem] w-full rounded-2xl bg-background-muted/60 border border-border-light p-3 transition-colors', isOver && 'border-primary-dark')}
        >
            <header className="flex items-center justify-between px-1 pb-3">
                <h2 id={`col-${column.id}`} className="flex items-center gap-2 text-sm font-semibold text-text-primary">
                    {column.dot && <span className={cn('w-2.5 h-2.5 rounded-full', column.dot)} aria-hidden="true" />}
                    {column.title}
                    <span className="badge-neutral">{taskIds.length}</span>
                </h2>
                {onAdd && (
                    <button type="button" onClick={onAdd} className="p-1.5 rounded-lg text-text-muted hover:text-text-primary hover:bg-background-card" aria-label={`Add task to ${column.title}`}>
                        <Plus className="w-4 h-4" />
                    </button>
                )}
            </header>
            <SortableContext id={column.id} items={taskIds} strategy={verticalListSortingStrategy}>
                <ul ref={setNodeRef} className="flex-1 space-y-2 min-h-[6rem]">
                    {taskIds.map((id) => tasksById[id] && <SortableCard key={id} task={tasksById[id]} onOpen={onOpen} />)}
                    {taskIds.length === 0 && (
                        <li className="rounded-xl border-2 border-dashed border-border p-4 text-center text-xs text-text-muted">
                            Drop tasks here
                        </li>
                    )}
                </ul>
            </SortableContext>
        </section>
    );
};

/** Kanban board: drag tasks between columns (status or priority) and reorder within a column. */
const Board = () => {
    const { tasks, fetchTasks, reorderTasks, toggleComplete } = useTasks();
    const [grouping, setGrouping] = useState(() => localStorage.getItem('boardGrouping') || 'status');
    const [columnsState, setColumnsState] = useState(null); // only set while dragging
    const [activeId, setActiveId] = useState(null);
    const [editing, setEditing] = useState(null);
    const [newTask, setNewTask] = useState(null);

    useEffect(() => {
        fetchTasks();
    }, [fetchTasks]);

    useEffect(() => {
        localStorage.setItem('boardGrouping', grouping);
    }, [grouping]);

    const columns = GROUPINGS[grouping];
    const tasksById = useMemo(() => Object.fromEntries(tasks.map((t) => [t._id, t])), [tasks]);
    const derived = useMemo(() => buildColumns(tasks, columns), [tasks, columns]);
    const board = columnsState || derived;

    const sensors = useSensors(
        useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
        useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
    );

    const columnOf = (id) => (board[id] ? id : Object.keys(board).find((c) => board[c].includes(id)));
    const columnTitle = (id) => columns.find((c) => c.id === id)?.title || id;

    const onDragStart = ({ active }) => {
        setActiveId(active.id);
        setColumnsState(derived);
    };

    // Move the card between columns while dragging, so the drop position previews correctly
    const onDragOver = ({ active, over }) => {
        if (!over) return;
        const from = columnOf(active.id);
        const to = columnOf(over.id);
        if (!from || !to || from === to) return;
        setColumnsState((prev) => {
            const source = prev[from].filter((id) => id !== active.id);
            const target = [...prev[to]];
            const overIndex = target.indexOf(over.id);
            target.splice(overIndex >= 0 ? overIndex : target.length, 0, active.id);
            return { ...prev, [from]: source, [to]: target };
        });
    };

    const onDragEnd = async ({ active, over }) => {
        const snapshot = columnsState;
        setActiveId(null);
        setColumnsState(null);
        if (!over || !snapshot) return;

        const to = Object.keys(snapshot).find((c) => snapshot[c].includes(active.id));
        const originalColumn = Object.keys(derived).find((c) => derived[c].includes(active.id));
        let ids = snapshot[to];
        const overIndex = ids.indexOf(over.id);
        const activeIndex = ids.indexOf(active.id);
        if (overIndex >= 0 && activeIndex !== overIndex) ids = arrayMove(ids, activeIndex, overIndex);

        const task = tasksById[active.id];
        const orders = ids.map((id, index) => ({
            id,
            order: index,
            ...(grouping === 'priority' && id === active.id && to !== originalColumn ? { priority: to } : {}),
        }));
        await reorderTasks(orders);

        // Moving between To do / Done completes or reopens the task (and schedules repeats)
        if (grouping === 'status' && to !== originalColumn && task && task.status !== to) {
            await toggleComplete(task._id);
        }
    };

    const announcements = {
        onDragStart: ({ active }) => `Picked up ${tasksById[active.id]?.title}.`,
        onDragOver: ({ active, over }) =>
            over ? `${tasksById[active.id]?.title} is over ${columnTitle(columnOf(over.id))}.` : undefined,
        onDragEnd: ({ active, over }) =>
            over ? `${tasksById[active.id]?.title} dropped in ${columnTitle(columnOf(over.id))}.` : `${tasksById[active.id]?.title} dropped.`,
        onDragCancel: ({ active }) => `Moving ${tasksById[active.id]?.title} was cancelled.`,
    };

    return (
        <div className="space-y-6">
            <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-text-primary">Board</h1>
                    <p className="text-text-secondary mt-1">Drag tasks between columns, or use the handle with Space and the arrow keys.</p>
                </div>
                <Tabs value={grouping} onValueChange={setGrouping}>
                    <TabsList aria-label="Group board by">
                        <TabsTrigger value="status">By status</TabsTrigger>
                        <TabsTrigger value="priority">By priority</TabsTrigger>
                    </TabsList>
                </Tabs>
            </div>

            <QuickAdd />

            <DndContext
                sensors={sensors}
                collisionDetection={closestCorners}
                onDragStart={onDragStart}
                onDragOver={onDragOver}
                onDragEnd={onDragEnd}
                onDragCancel={() => {
                    setActiveId(null);
                    setColumnsState(null);
                }}
                accessibility={{ announcements }}
            >
                <div className="flex gap-4 overflow-x-auto pb-2 scrollbar-thin">
                    {columns.map((column) => (
                        <Column
                            key={column.id}
                            column={column}
                            taskIds={board[column.id] || []}
                            tasksById={tasksById}
                            onOpen={setEditing}
                            onAdd={column.id === 'completed' ? null : () => setNewTask(grouping === 'priority' ? { priority: column.id } : {})}
                        />
                    ))}
                </div>
                <DragOverlay>{activeId && tasksById[activeId] ? <CardBody task={tasksById[activeId]} dragging /> : null}</DragOverlay>
            </DndContext>

            {editing && <TaskModal isOpen task={editing} onClose={() => setEditing(null)} />}
            {newTask && <TaskModal isOpen defaults={newTask} onClose={() => setNewTask(null)} />}
        </div>
    );
};

export default Board;
