import { useEffect, useRef, useState } from 'react';
import { Alert, Button, Space, App, Tag, Modal, Input } from 'antd';
import { ProTable, type ProColumns } from '@ant-design/pro-components';
import { listPendingReviews, passReview, rejectReview } from '../api/endpoints';
import type { PendingReview } from '../api/types';
import PageContainer from '../components/PageContainer';

export default function Reviews() {
  const { message } = App.useApp();
  const [list, setList] = useState<PendingReview[]>([]);
  const [loading, setLoading] = useState(false);
  const request = useRef(0);
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [target, setTarget] = useState<PendingReview | null>(null);
  const [opinion, setOpinion] = useState('');

  const load = async () => {
    const id = ++request.current;
    setLoading(true);
    try {
      const rows = await listPendingReviews();
      if (id !== request.current) return;
      setFailed(false);
      setList(rows);
    } catch {
      if (id !== request.current) return;
      setFailed(true);
      setList([]);
    } finally {
      if (id === request.current) setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const openDecision = (row: PendingReview, reject: boolean) => {
    setOpinion('');
    setRejecting(reject);
    setTarget(row);
  };

  const submit = async () => {
    if (!target || saving || (rejecting && !opinion.trim())) return;
    setSaving(true);
    try {
      if (rejecting) await rejectReview(target.encounterId, opinion.trim());
      else await passReview(target.encounterId);
      message.success(rejecting ? '已驳回' : '审方通过，已放行计费');
      setTarget(null);
      await load();
    } catch {
      message.error('未能确认处理结果，请刷新列表核对状态');
    } finally {
      setSaving(false);
    }
  };

  const columns: ProColumns<PendingReview>[] = [
    { title: '就诊号', dataIndex: 'encounterId', width: 90 },
    { title: '患者ID', dataIndex: 'patientId', width: 90 },
    { title: '科室', dataIndex: 'deptCode', width: 100 },
    { title: '医生', dataIndex: 'doctorName', width: 120 },
    {
      title: '药品明细',
      render: (_, r) => (
        <Space direction="vertical" size={2}>
          {r.items.map((it) => (
            <span key={it.orderId}>
              <Tag color="gold">{it.itemName}</Tag>×{it.quantity} = ¥{it.amount}
            </span>
          ))}
        </Space>
      ),
    },
    {
      title: '操作',
      fixed: 'right',
      width: 160,
      render: (_, r) => (
        <Space>
          <Button
            type="primary"
            size="small"
            disabled={saving || loading}
            onClick={() => openDecision(r, false)}
          >
            通过
          </Button>
          <Button danger size="small" disabled={saving || loading} onClick={() => openDecision(r, true)}>
            驳回
          </Button>
        </Space>
      ),
    },
  ];

  return (
    <PageContainer title="药师审方" subtitle="药品医嘱审核，通过后放行计费">
      {failed ? (
        <Alert
          type="error"
          showIcon
          message="待审列表加载失败"
          action={
            <Button loading={loading} onClick={load}>
              重新加载
            </Button>
          }
        />
      ) : (
        <ProTable<PendingReview>
          rowKey="encounterId"
          headerTitle="待审处方"
          loading={loading}
          dataSource={list}
          columns={columns}
          scroll={{ x: 920 }}
          search={false}
          pagination={false}
          cardBordered
          options={{ reload: load, density: true, setting: true, fullScreen: true }}
        />
      )}

      <Modal
        title={rejecting ? '确认驳回' : '确认通过审方'}
        open={!!target}
        onOk={submit}
        onCancel={() => !saving && setTarget(null)}
        confirmLoading={saving}
        cancelButtonProps={{ disabled: saving }}
        okText={rejecting ? '驳回' : '通过'}
        okButtonProps={{ danger: rejecting, disabled: rejecting && !opinion.trim() }}
      >
        {target && (
          <p>
            {rejecting ? (
              <>
                就诊号 {target.encounterId} · 患者 ID {target.patientId}
              </>
            ) : (
              <>
                就诊号 {target.encounterId} · 患者 ID {target.patientId} · 共 {target.items.length}{' '}
                项，确认后将放行计费。
              </>
            )}
          </p>
        )}
        {rejecting && (
          <Input.TextArea
            disabled={saving}
            rows={3}
            aria-label="驳回意见"
            placeholder="请填写驳回意见"
            value={opinion}
            onChange={(e) => setOpinion(e.target.value)}
          />
        )}
      </Modal>
    </PageContainer>
  );
}
