import { useEffect, useRef, useState } from 'react';
import { Alert, List, Card, Button, Space, App, Tag, Switch, Badge, Empty, Typography } from 'antd';
import { ReloadOutlined, CheckOutlined } from '@ant-design/icons';
import { inbox, markRead, markAllRead } from '../api/endpoints';
import type { Notification } from '../api/types';
import PageContainer from '../components/PageContainer';

const receivedAt = new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false,
});

export default function Notifications() {
  const { message, modal } = App.useApp();
  const [list, setList] = useState<Notification[]>([]);
  const [onlyUnread, setOnlyUnread] = useState(false);
  const [loading, setLoading] = useState(false);

  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const busy = loading || saving;
  const latest = useRef(0);
  const load = async (unreadOnly = onlyUnread) => {
    const id = ++latest.current;
    setLoading(true);
    try {
      const rows = await inbox(unreadOnly);
      if (id !== latest.current) return;
      setList(rows);
      setFailed(false);
    } catch {
      if (id !== latest.current) return;
      setFailed(true);
      setList([]);
    } finally {
      if (id === latest.current) setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onRead = async (n: Notification) => {
    if (n.read || busy) return;
    setSaving(true);
    try {
      await markRead(n.id);
    } catch {
      // 接口层已提示，重新读取以核对服务端状态。
    } finally {
      await load();
      setSaving(false);
    }
  };

  const onReadAll = async () => {
    modal.confirm({
      title: '将全部通知标为已读？',
      content: '此操作会更新当前账号的所有未读通知。',
      okText: '全部已读',
      cancelText: '取消',
      onOk: async () => {
        setSaving(true);
        try {
          const { updated } = await markAllRead();
          message.success(`已标记 ${updated} 条为已读`);
        } finally {
          await load();
          setSaving(false);
        }
      },
    });
  };

  return (
    <PageContainer
      title="通知 / 待办收件箱"
      subtitle="审方、退费、缴费等业务事件的实时通知"
      extra={
        <Space wrap>
          <span style={{ fontSize: 13 }}>只看未读</span>
          <Switch
            aria-label="只看未读" disabled={busy} checked={onlyUnread}
            onChange={(v) => {
              setOnlyUnread(v);
              load(v);
            }}
          />
          <Button disabled={busy} icon={<ReloadOutlined />} onClick={() => load()}>
            刷新
          </Button>
          <Button type="primary" icon={<CheckOutlined />} disabled={busy || failed || !list.some(n => !n.read)} onClick={onReadAll}>
            全部已读
          </Button>
        </Space>
      }
    >
      <Card variant="borderless">
        {failed ? <Alert type="error" showIcon message="通知加载失败" action={<Button loading={loading} onClick={() => load()}>重新加载</Button>} /> : list.length === 0 && !loading ? (
          <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={onlyUnread ? "没有未读通知" : "暂无通知"} />
        ) : (
          <List
            loading={loading}
            dataSource={list}
            renderItem={(n) => (
              <List.Item
                actions={[
                  n.read ? (
                    <Tag key="r">已读</Tag>
                  ) : (
                    <Button key="r" type="link" size="small" disabled={busy} onClick={() => onRead(n)}>
                      标为已读
                    </Button>
                  ),
                ]}
                style={{ borderRadius: 8, paddingInline: 8 }}
              >
                <List.Item.Meta
                  avatar={<Badge dot={!n.read} offset={[-2, 4]}><Tag color="purple" style={{ margin: 0 }}>{n.type}</Tag></Badge>}
                  title={
                    <span style={{ fontWeight: n.read ? 400 : 600 }}>{n.title}</span>
                  }
                  description={
                    <div>
                      <div>{n.content}</div>
                      <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                        {n.bizType} #{n.bizId} · {Number.isFinite(Date.parse(n.createdAt)) ? receivedAt.format(new Date(n.createdAt)) + '（北京时间）' : '—'}
                      </Typography.Text>
                    </div>
                  }
                />
              </List.Item>
            )}
          />
        )}
      </Card>
    </PageContainer>
  );
}
