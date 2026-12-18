import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { supabase } from '../services/supabase';

interface ListItem {
  id: string;
  title: string;
  done: boolean | null;
}

export default function ListDetails() {
  const { id } = useParams();
  const [items, setItems] = useState<ListItem[]>([]);
  const [listTitle, setListTitle] = useState('');
  const [newItem, setNewItem] = useState('');

  useEffect(() => {
    let cancelled = false;

    async function loadInitialData() {
      if (!id) return;

      const [listResult, itemsResult] = await Promise.all([
        supabase
          .from('lists')
          .select('*')
          .eq('id', id)
          .single(),
        supabase
          .from('list_items')
          .select('*')
          .eq('list_id', id),
      ]);

      if (cancelled) return;

      if (listResult.data) {
        setListTitle(listResult.data.title);
      }

      if (itemsResult.error) {
        console.error(itemsResult.error);
        return;
      }

      setItems(itemsResult.data || []);
    }

    void loadInitialData();

    return () => {
      cancelled = true;
    };
  }, [id]);

  async function loadItems() {
    if (!id) return;

    const { data, error } = await supabase
      .from('list_items')
      .select('*')
      .eq('list_id', id);

    if (error) {
      console.error(error);
      return;
    }

    setItems(data || []);
  }

  async function deleteItem(itemId: string) {
    const { error } = await supabase
      .from('list_items')
      .delete()
      .eq('id', itemId);

    if (error) {
      alert(JSON.stringify(error));
      return;
    }

    await loadItems();
  }

  async function addItem() {
    if (!newItem.trim() || !id) return;

    const { error } = await supabase
      .from('list_items')
      .insert([
        {
          list_id: id,
          title: newItem,
        },
      ]);

    if (error) {
      alert(JSON.stringify(error));
      console.error(error);
      return;
    }

    setNewItem('');
    await loadItems();
  }

  async function toggleDone(item: ListItem) {
    const { error } = await supabase
      .from('list_items')
      .update({ done: !item.done })
      .eq('id', item.id);

    if (error) {
      console.error(error);
      return;
    }

    await loadItems();
  }

  async function editItem(item: ListItem) {
    const newTitle = prompt('Новое название:', item.title);

    if (!newTitle?.trim()) return;

    const { error } = await supabase
      .from('list_items')
      .update({ title: newTitle })
      .eq('id', item.id);

    if (error) {
      alert(JSON.stringify(error));
      return;
    }

    await loadItems();
  }

  return (
    <div>
      <h1>Список</h1>
      <h2>{listTitle}</h2>

      <input
        type="text"
        placeholder={listTitle === 'Покупки' ? 'Что купить?' : 'Новая задача'}
        value={newItem}
        onChange={(e) => setNewItem(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            void addItem();
          }
        }}
      />

      <button onClick={() => void addItem()} disabled={!newItem.trim()}>
        {listTitle === 'Покупки' ? 'Добавить покупку' : 'Добавить задачу'}
      </button>

      {items.map((item) => (
        <div
          key={item.id}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '10px',
            marginBottom: '8px',
          }}
        >
          <input
            type="checkbox"
            checked={item.done || false}
            onChange={() => void toggleDone(item)}
          />

          <span
            style={{
              textDecoration: item.done ? 'line-through' : 'none',
              minWidth: '200px',
              display: 'inline-block',
            }}
          >
            {item.title}
          </span>

          <button
            onClick={() => void editItem(item)}
            style={{
              padding: '4px 8px',
              cursor: 'pointer',
            }}
          >
            Изменить
          </button>

          <button
            onClick={() => void deleteItem(item.id)}
            style={{
              padding: '4px 8px',
              cursor: 'pointer',
            }}
          >
            Удалить
          </button>
        </div>
      ))}
    </div>
  );
}
