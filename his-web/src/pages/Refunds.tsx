import { useEffect, useRef, useState } from 'react';
import { Alert, Button, Space, App, Modal, Input } from 'antd';
import { ProTable, type ProColumns } from '@ant-design/pro-components';
import { listPendingRefunds, approveRefund, rejectRefund } from '../api/endpoints';
import type { RefundRequest } from '../api/types';
import PageContainer from '../components/PageContainer';
import StatusTag from '../components/StatusTag';

export default function Refunds() {
  const { message } = App.useApp();
  const [list, setList] = useState<RefundRequest[]>([]);
  const [loading, setLoading] = useState(false);
  const request = useRef(0);
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [target, setTarget] = useState<RefundRequest | null>(null);
  const [opinion, setOpinion] = useState('');

  const load = async () => {
    const id = ++request.current;
    setLoading(true);
    try {
      const rows = await listPendingRefunds();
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

  const openDecision = (row: RefundRequest, reject: boolean) => {
    setOpinion('');
    setRejecting(reject);
    setTarget(row);
  };

  const submit = async () => {
    if (!target || saving || (rejecting && !opinion.trim())) return;
    setSaving(true);
    try {
      if (rejecting) await rejectRefund(target.id, opinion.trim());
      else await approveRefund(target.id);
      message.success(rejecting ? '已驳回' : '退费已批准');
      setTarget(null);
      await load();
    } catch {
      message.error('未能确认处理结果，请刷新列表核对状态');
    } finally {
      setSaving(false);
    }
  };

  const columns: ProColumns<RefundRequest>[] = [
    { title: '申请ID', dataIndex: 'id', width: 80 },
    { title: '账单ID', dataIndex: 'invoiceId', width: 80 },
    { title: '就诊号', dataIndex: 'encounterId', width: 90 },
    { title: '金额', dataIndex: 'amount', width: 100, render: (_, r) => `¥${r.amount}` },
    { title: '原因', dataIndex: 'reason', ellipsis: true },
    { title: '申请人', dataIndex: 'applicantName', width: 110 },
    { title: '状态', dataIndex: 'status', width: 100, render: (_, r) => <StatusTag status={r.status} /> },
    {
      title: '操作',
      fixed: 'right',
      width: 150,
      render: (_, r) => (
        <Space>
          <Button
            type="primary"
            size="small"
            disabled={saving || loading}
            onClick={() => openDecision(r, false)}
          >
            批准
          </Button>
          <Button danger size="small" disabled={saving || loading} onClick={() => openDecision(r, true)}>
            驳回
          </Button>
        </Space>
      ),
    },
  ];

  return (
    <PageContainer title="退费审批" subtitle="管理员审批退费申请，批准后自动撤销已执行医嘱">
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
        <ProTable<RefundRequest>
          rowKey="id"
          headerTitle="待审退费申请"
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
        title={rejecting ? '确认驳回' : '确认批准退费'}
        open={!!target}
        onOk={submit}
        onCancel={() => !saving && setTarget(null)}
        confirmLoading={saving}
        cancelButtonProps={{ disabled: saving }}
        okText={rejecting ? '驳回' : '批准'}
        okButtonProps={{ danger: true, disabled: rejecting && !opinion.trim() }}
      >
        {target && (
          <p>
            {rejecting ? (
              <>
                就诊号 {target.encounterId} · 申请 #{target.id}
              </>
            ) : (
              <>
                申请 #{target.id} · 账单 #{target.invoiceId} · 退费 ¥{target.amount}，批准后将撤销已执行医嘱。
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
