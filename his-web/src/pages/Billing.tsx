import { useState } from 'react';
import {
  Alert,
  Card,
  InputNumber,
  Button,
  Space,
  App,
  Descriptions,
  Table,
  Select,
  Modal,
  Input,
  Statistic,
  Empty,
} from 'antd';
import { getInvoiceByEncounter, payInvoice, requestRefund } from '../api/endpoints';
import type { Invoice } from '../api/types';
import { useAuth } from '../store/auth';
import PageContainer from '../components/PageContainer';
import StatusTag from '../components/StatusTag';

export default function Billing() {
  const { message } = App.useApp();
  const isCashier = useAuth((s) => s.hasAnyRole(['CASHIER']));
  const [encounterId, setEncounterId] = useState<number | null>(null);
  const [invoice, setInvoice] = useState<Invoice | null>(null);
  const [payMethod, setPayMethod] = useState('CASH');
  const [refundOpen, setRefundOpen] = useState(false);
  const [reason, setReason] = useState('');

  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [payOpen, setPayOpen] = useState(false);
  const methods = { CASH: '现金', WECHAT: '微信', ALIPAY: '支付宝', CARD: '银行卡' };

  const load = async () => {
    if (!encounterId) return;
    setBusy(true);
    setFailed(false);
    try {
      setInvoice(await getInvoiceByEncounter(encounterId));
    } catch {
      setInvoice(null);
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  const onPay = async () => {
    if (!invoice || busy) return;
    setBusy(true);
    try {
      const updated = await payInvoice(invoice.id, payMethod);
      setInvoice(updated);
      setPayOpen(false);
      message.success('缴费成功,已推进医嘱执行 / 生成病历');
    } catch {
      message.error('请查询账单核对缴费结果');
      setPayOpen(false);
      setInvoice(null);
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  const onRequestRefund = async () => {
    if (!invoice || busy || !reason.trim()) return;
    setBusy(true);
    try {
      await requestRefund(invoice.id, reason);
      message.success('退费申请已提交,等待管理员审批');
      setRefundOpen(false);
      setReason('');
      await load();
    } catch {
      message.error('请核对退费申请状态');
    } finally {
      setBusy(false);
    }
  };

  return (
    <PageContainer title="门诊收费" subtitle="按就诊号查询账单、缴费与发起退费">
      <Card title="账单查询" variant="borderless">
        <Space wrap>
          就诊号：
          <InputNumber
            aria-label="就诊号"
            min={1}
            precision={0}
            disabled={busy}
            value={encounterId}
            onChange={(v) => {
              setEncounterId(v);
              setInvoice(null);
              setFailed(false);
              setReason('');
            }}
            onPressEnter={load}
            placeholder="就诊号"
          />
          <Button type="primary" disabled={!encounterId} loading={busy} onClick={load}>
            查账单
          </Button>
        </Space>
      </Card>

      {invoice ? (
        <Card
          title={`账单 #${invoice.id}`}
          variant="borderless"
          extra={<StatusTag status={invoice.status} />}
        >
          <Space size="large" style={{ marginBottom: 16 }}>
            <Statistic
              title="应收金额"
              value={invoice.totalAmount}
              prefix="¥"
              precision={2}
              valueStyle={{ color: '#cf1322' }}
            />
            {invoice.payMethod && <Statistic title="支付方式" value={invoice.payMethod} />}
          </Space>
          <Descriptions size="small" column={{ xs: 1, sm: 2, md: 3 }} bordered style={{ marginBottom: 16 }}>
            <Descriptions.Item label="患者ID">{invoice.patientId}</Descriptions.Item>
            <Descriptions.Item label="科室">{invoice.deptCode}</Descriptions.Item>
            <Descriptions.Item label="就诊号">{invoice.encounterId}</Descriptions.Item>
          </Descriptions>
          <Table
            scroll={{ x: 540 }}
            rowKey="orderId"
            size="middle"
            pagination={false}
            dataSource={invoice.items}
            columns={[
              { title: '医嘱ID', dataIndex: 'orderId' },
              { title: '项目', dataIndex: 'itemName' },
              { title: '数量', dataIndex: 'quantity' },
              { title: '金额', dataIndex: 'amount', render: (v: number) => `¥${v}` },
            ]}
          />

          <Space style={{ marginTop: 16 }}>
            {invoice.status === 'UNPAID' && (
              <>
                <Select
                  aria-label="支付方式"
                  disabled={busy}
                  value={payMethod}
                  onChange={setPayMethod}
                  style={{ width: 140 }}
                  options={[
                    { value: 'CASH', label: '现金' },
                    { value: 'WECHAT', label: '微信' },
                    { value: 'ALIPAY', label: '支付宝' },
                    { value: 'CARD', label: '银行卡' },
                  ]}
                />
                <Button type="primary" disabled={busy} onClick={() => setPayOpen(true)}>
                  缴费
                </Button>
              </>
            )}
            {invoice.status === 'PAID' && isCashier && (
              <Button danger disabled={busy} onClick={() => setRefundOpen(true)}>
                发起退费
              </Button>
            )}
          </Space>
        </Card>
      ) : (
        <Card variant="borderless">
          {failed ? (
            <Alert type="error" showIcon message="账单状态未知，请重新查询" />
          ) : (
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description={busy ? '查询中…' : '输入就诊号查询账单'}
            />
          )}
        </Card>
      )}

      <Modal
        title="确认缴费"
        open={payOpen}
        onOk={onPay}
        confirmLoading={busy}
        onCancel={() => !busy && setPayOpen(false)}
        okText="确认缴费"
      >
        账单 #{invoice?.id} · 患者 ID {invoice?.patientId} · {methods[payMethod as keyof typeof methods]} ¥
        {invoice?.totalAmount}
      </Modal>
      <Modal
        title={`发起退费申请 · 账单 #${invoice?.id} · ¥${invoice?.totalAmount}`}
        confirmLoading={busy}
        open={refundOpen}
        onOk={onRequestRefund}
        onCancel={() => {
          if (!busy) {
            setRefundOpen(false);
            setReason('');
          }
        }}
        okButtonProps={{ disabled: !reason.trim() }}
      >
        <Input.TextArea
          disabled={busy}
          aria-label="退费原因"
          rows={3}
          placeholder="退费原因"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
      </Modal>
    </PageContainer>
  );
}
