import { useState } from 'react';
import { Alert, Card, InputNumber, Button, Space, App, Typography, Empty } from 'antd';
import { FileTextOutlined } from '@ant-design/icons';
import { generateEmr, getEmrDocument } from '../api/endpoints';
import { useAuth } from '../store/auth';
import PageContainer from '../components/PageContainer';

export default function Emr() {
  const { message } = App.useApp();
  const isDoctor = useAuth((s) => s.hasAnyRole(['DOCTOR']));
  const [encounterId, setEncounterId] = useState<number | null>(null);
  const [bundle, setBundle] = useState<string>('');
  const [loading, setLoading] = useState(false);

  const [generating, setGenerating] = useState(false);
  const [failed, setFailed] = useState(false);
  const busy = loading || generating;

  const onGenerate = async () => {
    if (!encounterId || busy) return;
    setGenerating(true);
    setBundle('');
    setFailed(false);
    try {
      const docId = await generateEmr(encounterId);
      message.success(`病历已生成，文档编号 ${docId}`);
    } catch {
      message.warning('生成结果未确认，请先查询病历');
    } finally {
      setGenerating(false);
    }
  };

  const onView = async () => {
    if (!encounterId || busy) return;
    setBundle('');
    setFailed(false);
    setLoading(true);
    try {
      const raw = await getEmrDocument(encounterId);
      try {
        setBundle(JSON.stringify(JSON.parse(raw), null, 2));
      } catch {
        setBundle(raw);
      }
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  };

  return (
    <PageContainer title="病历 / FHIR" subtitle="查看 HAPI FHIR R4 输出的病历 Bundle">
      <Card title={<><FileTextOutlined /> 病历文档 / FHIR R4 Bundle</>} variant="borderless">
        <Space wrap>
          就诊号：
          <InputNumber aria-label="就诊号" min={1} precision={0} disabled={busy} value={encounterId} onChange={(v) => { setEncounterId(v); setBundle(''); setFailed(false); }} onPressEnter={onView} placeholder="就诊号" />
          {isDoctor && <Button loading={generating} disabled={!encounterId || loading} onClick={onGenerate}>生成 / 刷新病历</Button>}
          <Button type="primary" disabled={!encounterId || generating} loading={loading} onClick={onView}>
            查看 FHIR Bundle
          </Button>
        </Space>
        <Typography.Paragraph type="secondary" style={{ marginTop: 12, marginBottom: 0 }}>
          缴费完成后系统自动生成病历。输入就诊号可查看 FHIR 原文。
        </Typography.Paragraph>
      </Card>

      <Card title={bundle ? `就诊号 ${encounterId} · FHIR Bundle` : "FHIR Bundle"} loading={busy} variant="borderless">
        {bundle ? (
          <pre tabIndex={0} aria-label="病历原文"
            style={{
              maxHeight: 560,
              overflow: 'auto',
              background: '#0d1117',
              color: '#c9d1d9',
              padding: 16,
              borderRadius: 8,
              fontSize: 12,
              lineHeight: 1.6,
              margin: 0,
            }}
          >
            {bundle}
          </pre>
        ) : failed ? (
          <Alert showIcon type="error" message="病历读取失败" action={<Button onClick={onView}>重试</Button>} />
        ) : (
          <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="查询就诊号以查看病历 Bundle" />
        )}
      </Card>
    </PageContainer>
  );
}
