import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../services/supabase';
import {
  formatDateBerlin,
  getBerlinDateTimeInstant,
  getTodayBerlin,
} from '../utils/date';

interface Reminder {
  id: string;
  title: string;
  due_date: string | null;
  reminder_time: string | null;
  is_completed: boolean;
}

export default function Home() {
  const [todayReminders, setTodayReminders] = useState<Reminder[]>([]);
  const [overdueReminders, setOverdueReminders] = useState<Reminder[]>([]);
  const [upcomingReminders, setUpcomingReminders] = useState<Reminder[]>([]);

  const [listCount, setListCount] = useState(0);
  const [taskCount, setTaskCount] = useState(0);
  const [completedTaskCount, setCompletedTaskCount] = useState(0);
  const [incompleteTaskCount, setIncompleteTaskCount] = useState(0);
  const [reminderCount, setReminderCount] = useState(0);

  const getReminderDeadline = useCallback((reminder: Reminder): Date => {
    const dateOnly = String(reminder.due_date).split('T')[0];
    const time = reminder.reminder_time?.slice(0, 5) || '23:59';

    return getBerlinDateTimeInstant(dateOnly, time);
  }, []);

  async function enableNotifications() {
    if (!('Notification' in window)) {
      alert('Браузер не поддерживает уведомления');
      return;
    }

    try {
      const permission = await Notification.requestPermission();

      if (permission === 'granted') {
        new Notification('Уведомления включены', {
          body: 'Теперь напоминания смогут показываться',
        });
      }
    } catch (error) {
      console.error('Ошибка включения уведомлений:', error);
    }
  }

  const loadDashboardCounters = useCallback(async () => {
    const [
      listsResult,
      tasksResult,
      completedResult,
      remindersResult,
    ] = await Promise.all([
      supabase
        .from('lists')
        .select('id', { count: 'exact', head: true }),
      supabase
        .from('list_items')
        .select('id', { count: 'exact', head: true }),
      supabase
        .from('list_items')
        .select('id', { count: 'exact', head: true })
        .eq('done', true),
      supabase
        .from('reminders')
        .select('id', { count: 'exact', head: true }),
    ]);

    if (listsResult.error) {
      console.error('Ошибка подсчёта списков:', listsResult.error);
    } else {
      setListCount(listsResult.count ?? 0);
    }

    if (tasksResult.error) {
      console.error('Ошибка подсчёта задач:', tasksResult.error);
    }

    if (completedResult.error) {
      console.error('Ошибка подсчёта выполненных задач:', completedResult.error);
    }

    if (!tasksResult.error && !completedResult.error) {
      const total = tasksResult.count ?? 0;
      const completed = completedResult.count ?? 0;

      setTaskCount(total);
      setCompletedTaskCount(completed);
      setIncompleteTaskCount(total - completed);
    }

    if (remindersResult.error) {
      console.error('Ошибка подсчёта напоминаний:', remindersResult.error);
    } else {
      setReminderCount(remindersResult.count ?? 0);
    }
  }, []);

  const loadTodayReminders = useCallback(async () => {
    const today = getTodayBerlin();
    const now = Date.now();

    const { data, error } = await supabase
      .from('reminders')
      .select('*')
      .eq('is_completed', false);

    if (error) {
      console.error('Ошибка загрузки напоминаний:', error);
      return;
    }

    const allReminders = (data || []) as Reminder[];

    const overdue = allReminders.filter((reminder) => {
      if (!reminder.due_date) return false;
      return getReminderDeadline(reminder).getTime() < now;
    });

    const todayList = allReminders
      .filter((reminder) => {
        if (!reminder.due_date) return false;

        const dateOnly = String(reminder.due_date).split('T')[0];

        return (
          dateOnly === today &&
          getReminderDeadline(reminder).getTime() >= now
        );
      })
      .sort(
        (a, b) =>
          getReminderDeadline(a).getTime() -
          getReminderDeadline(b).getTime(),
      );

    const upcoming = allReminders
      .filter((reminder) => {
        if (!reminder.due_date) return false;

        const dateOnly = String(reminder.due_date).split('T')[0];

        return (
          dateOnly !== today &&
          getReminderDeadline(reminder).getTime() >= now
        );
      })
      .sort(
        (a, b) =>
          getReminderDeadline(a).getTime() -
          getReminderDeadline(b).getTime(),
      )
      .slice(0, 5);

    setTodayReminders(todayList);
    setOverdueReminders(overdue);
    setUpcomingReminders(upcoming);
  }, [getReminderDeadline]);

  useEffect(() => {
    const initialLoad = window.setTimeout(() => {
      void loadTodayReminders();
      void loadDashboardCounters();
    }, 0);

    const interval = window.setInterval(() => {
      void loadTodayReminders();
    }, 60000);

    return () => {
      window.clearTimeout(initialLoad);
      window.clearInterval(interval);
    };
  }, [loadTodayReminders, loadDashboardCounters]);

  const cardStyle = {
    background: '#252730',
    border: '1px solid #41434d',
    borderRadius: '12px',
    padding: '14px',
    textAlign: 'center' as const,
  };

  const labelStyle = {
    color: '#b9bdc8',
    margin: '5px 0 0',
    fontSize: '14px',
  };

  const sectionStyle = {
    marginTop: '22px',
  };

  const cardLinkStyle = {
    textDecoration: 'none',
    color: 'inherit',
    display: 'block',
  };

  return (
    <div style={{ maxWidth: '650px', margin: '0 auto', padding: '12px' }}>
      <h1 style={{ textAlign: 'center' }}>Главная</h1>

      <div style={{ textAlign: 'center', marginBottom: '20px' }}>
        <button onClick={enableNotifications}>
          🔔 Включить уведомления
        </button>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
          gap: '12px',
        }}
      >
        <Link to="/lists" style={cardLinkStyle}>
          <div style={cardStyle}>
            <h2 style={{ margin: 0 }}>{listCount}</h2>
            <p style={labelStyle}>Списки</p>
          </div>
        </Link>

        <Link to="/tasks" style={cardLinkStyle}>
          <div style={cardStyle}>
            <h2 style={{ margin: 0 }}>{taskCount}</h2>
            <p style={labelStyle}>Все задачи</p>
          </div>
        </Link>

        <Link to="/tasks?status=completed" style={cardLinkStyle}>
          <div style={cardStyle}>
            <h2 style={{ margin: 0, color: '#48c774' }}>
              {completedTaskCount}
            </h2>
            <p style={labelStyle}>Выполнено</p>
          </div>
        </Link>

        <Link to="/tasks?status=active" style={cardLinkStyle}>
          <div style={cardStyle}>
            <h2 style={{ margin: 0 }}>{incompleteTaskCount}</h2>
            <p style={labelStyle}>Не выполнено</p>
          </div>
        </Link>
      </div>

      <Link to="/reminders" style={cardLinkStyle}>
        <div style={{ ...cardStyle, marginTop: '12px' }}>
          <h2 style={{ margin: 0 }}>{reminderCount}</h2>
          <p style={labelStyle}>Всего напоминаний</p>
        </div>
      </Link>

      <div style={sectionStyle}>
        <h2>Сегодня</h2>
        {todayReminders.map((reminder) => (
          <div key={reminder.id} style={{ marginBottom: '8px' }}>
            🟢 {reminder.title}
            {reminder.reminder_time &&
              ` (${reminder.reminder_time.slice(0, 5)})`}
          </div>
        ))}
      </div>

      <div style={sectionStyle}>
        <h2>Просрочено</h2>
        {overdueReminders.map((reminder) => (
          <div key={reminder.id} style={{ marginBottom: '8px' }}>
            🔴 {reminder.title}
            <span
              style={{
                color: 'red',
                fontWeight: 'bold',
                marginLeft: '6px',
              }}
            >
              {reminder.due_date &&
                `(${formatDateBerlin(
                  String(reminder.due_date).split('T')[0],
                )})`}
              {reminder.reminder_time &&
                ` ${reminder.reminder_time.slice(0, 5)}`}
            </span>
          </div>
        ))}
      </div>

      <div style={sectionStyle}>
        <h2>Ближайшие</h2>
        {upcomingReminders.map((reminder) => (
          <div key={reminder.id} style={{ marginBottom: '8px' }}>
            📅 {reminder.title}
            {reminder.due_date &&
              ` (${formatDateBerlin(
                String(reminder.due_date).split('T')[0],
              )})`}
            {reminder.reminder_time &&
              ` ${reminder.reminder_time.slice(0, 5)}`}
          </div>
        ))}
      </div>
    </div>
  );
}
