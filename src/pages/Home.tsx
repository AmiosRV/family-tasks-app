
import { useEffect, useState } from 'react';
import { supabase } from '../services/supabase';
import {
  formatDateBerlin,
  getBerlinDateTimeInstant,
  getTodayBerlin,
} from '../utils/date';

export default function Home() {
  const [todayReminders, setTodayReminders] = useState<any[]>([]);
  const [overdueReminders, setOverdueReminders] = useState<any[]>([]);
  const [upcomingReminders, setUpcomingReminders] = useState<any[]>([]);

  // Dashboard counters
  const [listCount, setListCount] = useState(0);
  const [taskCount, setTaskCount] = useState(0);
  const [completedTaskCount, setCompletedTaskCount] = useState(0);
  const [incompleteTaskCount, setIncompleteTaskCount] = useState(0);
  const [reminderCount, setReminderCount] = useState(0);

  function getReminderDeadline(reminder: any): Date {
    const dateOnly = String(reminder.due_date).split('T')[0];
    const time = reminder.reminder_time?.slice(0, 5) || '23:59';

    return getBerlinDateTimeInstant(dateOnly, time);
  }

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

  useEffect(() => {
    loadTodayReminders();
    loadDashboardCounters();

    const interval = window.setInterval(() => {
      loadTodayReminders();
    }, 60000);

    return () => window.clearInterval(interval);
  }, []);

  async function loadDashboardCounters() {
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
  }

  async function loadTodayReminders() {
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

    const allReminders = data || [];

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
  }

  return (
    <div>
      <h1>Главная</h1>

      <button onClick={enableNotifications}>
        🔔 Включить уведомления
      </button>

      {/* Dashboard counters */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
          gap: '10px',
          maxWidth: '420px',
          margin: '20px auto',
        }}
      >
        <div>
          <h2>{listCount}</h2>
          <p>Списки</p>
        </div>

        <div>
          <h2>{taskCount}</h2>
          <p>Все задачи</p>
        </div>

        <div>
          <h2 style={{ color: 'green' }}>{completedTaskCount}</h2>
          <p>Выполнено</p>
        </div>

        <div>
          <h2>{incompleteTaskCount}</h2>
          <p>Не выполнено</p>
        </div>
      </div>

      <div>
        <h2>{reminderCount}</h2>
        <p>Всего напоминаний</p>
      </div>

      <h2>Сегодня</h2>

      <div>
        {todayReminders.map((reminder) => (
          <div key={reminder.id}>
            🟢 {reminder.title}
            {reminder.reminder_time &&
              ` (${reminder.reminder_time.slice(0, 5)})`}
          </div>
        ))}
      </div>

      <h2>Просрочено</h2>

      <div>
        {overdueReminders.map((reminder) => (
          <div key={reminder.id}>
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

      <h2>Ближайшие</h2>

      <div>
        {upcomingReminders.map((reminder) => (
          <div key={reminder.id}>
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
