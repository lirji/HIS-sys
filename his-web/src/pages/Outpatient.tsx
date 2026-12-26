import { useRef, useState } from 'react';
import {
  Alert, Card, Form, Input, Button, InputNumber, Select, Table, Space, App, Tag, Descriptions, Divider, Popconfirm, Row, Col,
} from 'antd';
import {
  openEncounter, recordDiagnosis, addOrder, listOrders, submitOrders, cancelOrder, resubmitOrder,
} from '../api/endpoints';
import type { Encounter, Order } from '../api/types';
import PageContainer from '../components/PageContainer';
import StatusTag from '../components/StatusTag';

const ORDER_TYPES = [
  { value: 'DRUG', label: '药品(需药师审方)' },
  { value: 'EXAM', label: '检查' },
  { value: 'LAB', label: '检验' },
  { value: 'TREATMENT', label: '治疗' },
];

export default function Outpatient() {
  const { message, modal } = App.useApp();
  const [encounter, setEncounter] = useState<Encounter | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [apptId, setApptId] = useState<number | null>(null);
  const [diagForm] = Form.useForm();
  const [orderForm] = Form.useForm();

  const locked = useRef(false);
  const [busy, setBusy] = useState(false);
  const [ordersFailed, setOrdersFailed] = useState(false);
  const [diagnosisDirty, setDiagnosisDirty] = useState(false);
  const switching = !!encounter && apptId !== encounter.appointmentId;
  const disabled = busy || switching;

  async function run(task: () => Promise<void>) {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    try {
      await task();
    } catch {
      // 接口层已提示错误，保留未保存的输入。
    } finally {
      setBusy(false);
      locked.current = false;
    }
  }

  async function refreshOrders(id: number) {
    setOrders([]);
    setOrdersFailed(false);
    try {
      setOrders(await listOrders(id));
    } catch {
      setOrdersFailed(true);
    }
  }

  const open = () => {
    if (!apptId || locked.current) return;
    const load = () => run(async () => {
      const e = await openEncounter(apptId);
      if (e.appointmentId !== apptId) {
        message.error('返回的就诊与挂号不一致，请核对挂号 ID');
        return;
      }
      if (encounter) {
        diagForm.resetFields();
        diagForm.setFieldsValue({
          chiefComplaint: e.chiefComplaint ?? '',
          diagnosisCode: e.diagnosisCode ?? '',
          diagnosisName: e.diagnosisName ?? '',
        });
        orderForm.resetFields();
      }
      setDiagnosisDirty(false);
      setEncounter(e);
      await refreshOrders(e.id);
    });
    if (encounter && (diagnosisDirty || orderForm.isFieldsTouched())) {
      modal.confirm({
        title: `打开挂号 #${apptId}？`,
        content: `打开成功后将清除就诊 #${encounter.id} 尚未保存的诊断或医嘱。`,
        okText: '放弃并打开',
        cancelText: '继续编辑',
        onCancel: () => setApptId(encounter.appointmentId),
        onOk: load,
      });
    } else {
      void load();
    }
  };

  const onDiagnose = async (v: any) => {
    if (!encounter || disabled) return;
    const e = await recordDiagnosis(encounter.id, v);
    setEncounter(e);
    setDiagnosisDirty(false);
    message.success('诊断已记录');
  };

  const onAddOrder = async (v: any) => {
    if (!encounter || disabled) return;
    await addOrder(encounter.id, v);
    orderForm.resetFields();
    await refreshOrders(encounter.id);
    message.success('医嘱已添加');
  };

  const onSubmit = async () => {
    if (!encounter || disabled) return;
    await submitOrders(encounter.id);
    await refreshOrders(encounter.id);
    message.success('已提交,触发计费 / 审方');
  };

  const columns = [
    { title: 'ID', dataIndex: 'id', width: 60 },
    { title: '类型', dataIndex: 'orderType', render: (v: string) => <Tag>{v}</Tag> },
    { title: '项目', dataIndex: 'itemName' },
    { title: '数量', dataIndex: 'quantity', width: 70 },
    { title: '单价', dataIndex: 'unitPrice', render: (v: number) => `¥${v}` },
    { title: '金额', dataIndex: 'amount', render: (v: number) => `¥${v}` },
    {
      title: '状态',
      dataIndex: 'state',
      render: (v: string) => <StatusTag status={v} />,
    },
    {
      title: '操作',
      render: (_: any, r: Order) => (
        <Space>
          {r.state === 'REJECTED' && (
            <Button type="link" size="small" disabled={disabled} onClick={() => run(async () => {
              await resubmitOrder(r.encounterId, r.id);
              await refreshOrders(r.encounterId);
              message.success('已重新送审');
            })}>
              重新送审
            </Button>
          )}
          {(r.state === 'CREATED' || r.state === 'REJECTED') && (
            <Popconfirm title="作废该医嘱?" disabled={disabled} onConfirm={() => run(async () => {
              await cancelOrder(r.encounterId, r.id);
              await refreshOrders(r.encounterId);
              message.success('已作废');
            })}>
              <Button type="link" size="small" disabled={disabled} danger>作废</Button>
            </Popconfirm>
          )}
        </Space>
      ),
    },
  ];

  return (
    <PageContainer title="门诊医生站" subtitle="接诊、记录诊断、开立与提交医嘱">
      <Card title="接诊" variant="borderless">
        <Space wrap>
          挂号ID：
          <InputNumber disabled={busy} min={1} precision={0} value={apptId} onChange={(v) => setApptId(v)} onPressEnter={open} placeholder="挂号ID" />
          <Button type="primary" disabled={!apptId || busy} onClick={open}>接诊 / 打开就诊</Button>
        </Space>
        {switching && <Alert style={{ marginTop: 12 }} type="warning" showIcon
          message={`下方仍为挂号 #${encounter.appointmentId} 的就诊，已暂停编辑`}
          action={<Button disabled={busy} onClick={() => setApptId(encounter.appointmentId)}>返回原挂号</Button>} />}
      </Card>

      {encounter && (
        <>
          <Card title={`就诊 #${encounter.id}`} variant="borderless">
            <Descriptions size="small" column={{ xs: 1, sm: 2, md: 3 }} bordered>
              <Descriptions.Item label="患者ID">{encounter.patientId}</Descriptions.Item>
              <Descriptions.Item label="科室">{encounter.deptCode}</Descriptions.Item>
              <Descriptions.Item label="医生">{encounter.doctorName}</Descriptions.Item>
              <Descriptions.Item label="状态" span={3}>
                <StatusTag status={encounter.status} />
              </Descriptions.Item>
            </Descriptions>

            <Divider orientation="left">诊断</Divider>
            <Form key={encounter.id} form={diagForm} disabled={disabled} layout="vertical"
              initialValues={{ chiefComplaint: encounter.chiefComplaint ?? '', diagnosisCode: encounter.diagnosisCode ?? '', diagnosisName: encounter.diagnosisName ?? '' }}
              onValuesChange={() => setDiagnosisDirty(true)} onFinish={(v) => run(() => onDiagnose(v))} style={{ maxWidth: 640 }}>
              <Form.Item name="chiefComplaint" label="主诉">
                <Input.TextArea rows={2} placeholder="主诉" />
              </Form.Item>
              <Row gutter={16}>
                <Col span={12}>
                  <Form.Item name="diagnosisCode" label="诊断编码(ICD)" rules={[{ required: true }]}>
                    <Input placeholder="如 J00" />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item name="diagnosisName" label="诊断名称" rules={[{ required: true }]}>
                    <Input placeholder="如 急性鼻咽炎" />
                  </Form.Item>
                </Col>
              </Row>
              <Button type="primary" htmlType="submit">保存诊断</Button>
            </Form>
          </Card>

          <Card
            title="医嘱"
            variant="borderless"
            extra={
              <Popconfirm disabled={disabled || ordersFailed} title={`提交就诊 #${encounter.id} 的医嘱？`}
                description={`患者 #${encounter.patientId} · 药品将进入审方，其余直接计费。`} onConfirm={() => run(onSubmit)}>
                <Button type="primary" disabled={disabled || ordersFailed || !orders.length}>提交医嘱</Button>
              </Popconfirm>
            }
          >
            <Form form={orderForm} layout="inline" disabled={disabled || ordersFailed} onFinish={(v) => run(() => onAddOrder(v))} style={{ marginBottom: 16, rowGap: 12 }}>
              <Form.Item name="orderType" rules={[{ required: true }]} initialValue="DRUG">
                <Select options={ORDER_TYPES} style={{ width: 180 }} />
              </Form.Item>
              <Form.Item name="itemCode" rules={[{ required: true }]}>
                <Input placeholder="项目编码" />
              </Form.Item>
              <Form.Item name="itemName" rules={[{ required: true }]}>
                <Input placeholder="项目名称" />
              </Form.Item>
              <Form.Item name="quantity" rules={[{ required: true }]} initialValue={1}>
                <InputNumber placeholder="数量" min={1} />
              </Form.Item>
              <Form.Item name="unitPrice" rules={[{ required: true }]} initialValue={10}>
                <InputNumber placeholder="单价" min={0} prefix="¥" />
              </Form.Item>
              <Button htmlType="submit">添加医嘱</Button>
            </Form>
            {ordersFailed ? <Alert type="error" showIcon message="医嘱读取失败，请重新读取后再操作"
              action={<Button disabled={disabled} onClick={() => run(() => refreshOrders(encounter.id))}>重新读取</Button>} /> :
            <Table loading={busy} scroll={{ x: 760 }} rowKey="id" columns={columns} dataSource={orders} size="middle" pagination={false} />}
          </Card>
        </>
      )}
    </PageContainer>
  );
}
