import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { supabase } from '../services/supabase';

type Task = {
  id: string;
  list_id: string;
  title: string;
  done: boolean;
};

type TaskList = {
  id: string;
  title: string;
};

type FilterType = 'all' | 'active' | 'completed';

export default function Tasks() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [lists, setLists] = useState<TaskList[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchParams] = useSearchParams();

  const requestedStatus = searchParams.get('status');

  const filter: FilterType =
    requestedStatus === 'completed'
      ? 'completed'
      : requestedStatus === 'active'
        ? 'active'
        : 'all';

  async function loadTasks() {
    setLoading(true);

    const [tasksResult, listsResult] = await Promise.all([
      supabase
        .from('list_items')
        .select('*')
        .order('title', { ascending: true }),

      supabase
        .from('lists')
        .select('id, title')
        .order('title', { ascending: true }),
    ]);

    if (tasksResult.error) {
      console.error('Ошибка загрузки задач:', tasksResult.error);
      alert('Не удалось загрузить задачи');
      setLoading(false);
      return;
    }

    if (listsResult.error) {
      console.error('Ошибка загрузки списков:', listsResult.error);
      alert('Не удалось загрузить списки');
      setLoading(false);
      return;
    }

    setTasks(tasksResult.data || []);
    setLists(listsResult.data || []);
    setLoading(false);
  }

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      void loadTasks();
    }, 0);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, []);

  async function toggleDone(task: Task) {
    const { error } = await supabase
      .from('list_items')
      .update({ done: !task.done })
      .eq('id', task.id);

    if (error) {
      console.error('Ошибка изменения статуса задачи:', error);
      alert('Не удалось изменить статус задачи');
      return;
    }

    setTasks((currentTasks) =>
      currentTasks.map((item) =>
        item.id === task.id
          ? { ...item, done: !task.done }
          : item,
      ),
    );
  }

  const filteredTasks = tasks.filter((task) => {
    if (filter === 'active' && task.done) return false;
    if (filter === 'completed' && !task.done) return false;

    return true;
  });

  function getListTitle(listId: string) {
    return lists.find((list) => list.id === listId)?.title || 'Без списка';
  }

  const completedCount = tasks.filter((task) => task.done).length;
  const activeCount = tasks.length - completedCount;

  return (
    <div style={{ maxWidth: '700px', margin: '0 auto', padding: '12px' }}>
      <h1>Все задачи</h1>

      <div
        style={{
          display: 'flex',
          justifyContent: 'center',
          flexWrap: 'wrap',
          gap: '10px',
          marginBottom: '20px',
        }}
      >
        <Link to="/tasks">Все ({tasks.length})</Link>

        <Link to="/tasks?status=active">
          Не выполнено ({activeCount})
        </Link>

        <Link to="/tasks?status=completed">
          Выполнено ({completedCount})
        </Link>
      </div>

      {loading ? (
        <p>Загрузка задач...</p>
      ) : filteredTasks.length === 0 ? (
        <p>Задач в этой категории пока нет.</p>
      ) : (
        <div>
          {filteredTasks.map((task) => (
            <div
              key={task.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '12px',
                padding: '12px',
                marginBottom: '10px',
                border: '1px solid #41434d',
                borderRadius: '10px',
                background: '#252730',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  minWidth: 0,
                }}
              >
                <input
                  type="checkbox"
                  checked={!!task.done}
                  onChange={() => toggleDone(task)}
                />

                <div>
                  <div
                    style={{
                      textDecoration: task.done ? 'line-through' : 'none',
                      opacity: task.done ? 0.6 : 1,
                      overflowWrap: 'anywhere',
                    }}
                  >
                    {task.title}
                  </div>

                  <div
                    style={{
                      fontSize: '13px',
                      color: '#b9bdc8',
                      marginTop: '4px',
                    }}
                  >
                    {getListTitle(task.list_id)}
                  </div>
                </div>
              </div>

              <Link
                to={`/lists/${task.list_id}`}
                style={{ whiteSpace: 'nowrap' }}
              >
                Открыть список
              </Link>
            </div>
          ))}
        </div>
      )}

      <div style={{ marginTop: '20px' }}>
        <Link to="/">← На главную</Link>
      </div>
    </div>
  );
}
