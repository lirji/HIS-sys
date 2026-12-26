import { useEffect, useState } from 'react';
import { Card, Col, Row, Steps, Tag, theme, Tooltip } from 'antd';
import {
  ScheduleOutlined,
  TeamOutlined,
  PayCircleOutlined,
  InfoCircleOutlined,
} from '@ant-design/icons';
import type { EChartsOption } from 'echarts';
import { Link } from 'react-router-dom';
import PageContainer from '../components/PageContainer';
import StatCard from '../components/StatCard';
import EChart from '../components/EChart';
import { MENUS } from '../menu';
import { useAuth } from '../store/auth';
import { useThemeStore } from '../store/theme';
import { unreadCount } from '../api/endpoints';

const DEMO = (
  <Tooltip title="仅供演示，请勿用于临床或经营决策">
    <Tag icon={<InfoCircleOutlined />} color="default" style={{ marginInlineStart: 8 }}>
      示例数据
    </Tag>
  </Tooltip>
);

export default function Dashboard() {

  const { token } = theme.useToken();
  const primary = useThemeStore((s) => s.primary);
  const { user, hasAnyRole } = useAuth();
  const [unread, setUnread] = useState<number | null>();

  useEffect(() => {
    let active = true;
    unreadCount()
      .then((r) => { if (active) setUnread(r.count); })
      .catch(() => { if (active) setUnread(null); });
    return () => { active = false; };
  }, []);

  const visible = MENUS.filter((m) => m.path !== '/' && hasAnyRole(m.roles));

  const days = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];
  const trendOption: EChartsOption = {
    tooltip: { trigger: 'axis' },
    legend: { data: ['挂号量', '收入(百元)'], right: 0, top: 0, textStyle: { color: token.colorTextSecondary } },
    grid: { left: 8, right: 8, top: 40, bottom: 8, containLabel: true },
    xAxis: {
      type: 'category',
      boundaryGap: false,
      data: days,
      axisLine: { lineStyle: { color: token.colorBorder } },
      axisLabel: { color: token.colorTextSecondary },
    },
    yAxis: {
      type: 'value',
      splitLine: { lineStyle: { color: token.colorBorderSecondary } },
      axisLabel: { color: token.colorTextSecondary },
    },
    series: [
      {
        name: '挂号量',
        type: 'line',
        smooth: true,
        data: [120, 132, 101, 134, 190, 230, 110],
        itemStyle: { color: primary },
        areaStyle: { color: `${primary}33` },
        lineStyle: { width: 3 },
      },
      {
        name: '收入(百元)',
        type: 'line',
        smooth: true,
        data: [88, 95, 70, 112, 150, 198, 90],
        itemStyle: { color: '#13c2c2' },
        areaStyle: { color: '#13c2c233' },
        lineStyle: { width: 3 },
      },
    ],
  };

  const donutOption: EChartsOption = {
    tooltip: { trigger: 'item' },
    legend: { bottom: 0, textStyle: { color: token.colorTextSecondary } },
    series: [
      {
        type: 'pie',
        radius: ['48%', '72%'],
        center: ['50%', '44%'],
        avoidLabelOverlap: false,
        itemStyle: { borderRadius: 6, borderColor: token.colorBgContainer, borderWidth: 2 },
        label: { show: false },
        data: [
          { value: 38, name: '审方待办' },
          { value: 22, name: '退费审批' },
          { value: 30, name: '收费待结' },
          { value: 18, name: '系统通知' },
        ],
        color: [primary, '#13c2c2', '#722ed1', '#f5701a'],
      },
    ],
  };

  const deptOption: EChartsOption = {
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
    grid: { left: 8, right: 16, top: 16, bottom: 8, containLabel: true },
    xAxis: {
      type: 'value',
      splitLine: { lineStyle: { color: token.colorBorderSecondary } },
      axisLabel: { color: token.colorTextSecondary },
    },
    yAxis: {
      type: 'category',
      data: ['口腔科', '骨科', '儿科', '外科', '内科'],
      axisLine: { lineStyle: { color: token.colorBorder } },
      axisLabel: { color: token.colorTextSecondary },
    },
    series: [
      {
        type: 'bar',
        data: [56, 78, 95, 120, 156],
        barWidth: 16,
        itemStyle: {
          borderRadius: [0, 6, 6, 0],
          color: {
            type: 'linear',
            x: 0,
            y: 0,
            x2: 1,
            y2: 0,
            colorStops: [
              { offset: 0, color: `${primary}66` },
              { offset: 1, color: primary },
            ],
          },
        },
      },
    ],
  };

  return (
    <PageContainer
      title={`${user?.realName || user?.username || '医护人员'}，你好`}
      subtitle={
        <>
          当前角色
          {user?.roles.map((r) => (
            <Tag key={r} color={primary} style={{ marginInlineStart: 6 }}>
              {r}
            </Tag>
          ))}
        </>
      }
    >
      <nav className="clinical-links" aria-label="快捷入口">
        {visible.map((m) => (
          <Link key={m.path} to={m.path} style={{ background: token.colorBgContainer, borderColor: token.colorBorderSecondary, color: token.colorText }}>
            <span style={{ color: token.colorPrimary }}>{m.icon}</span>
            {m.label}
            {m.path === '/notifications' && <Tag color="blue">{unread === null ? '读取失败' : unread === undefined ? '读取中' : `${unread} 条未读`}</Tag>}
          </Link>
        ))}
      </nav>
      <div><strong>门诊概览</strong>{DEMO}</div>
      <Row gutter={[16, 16]}>
        <Col xs={24} md={8}>
          <StatCard title="今日挂号" value={1086} icon={<ScheduleOutlined />} color={primary} trend={12.5} />
        </Col>
        <Col xs={24} md={8}>
          <StatCard title="在诊患者" value={342} icon={<TeamOutlined />} color="#13c2c2" trend={3.2} />
        </Col>
        <Col xs={24} md={8}>
          <StatCard title="今日收入" value={86420} prefix="¥" icon={<PayCircleOutlined />} color="#722ed1" trend={-2.1} />
        </Col>

      </Row>

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={16}>
          <Card title="近 7 日挂号 / 收入趋势" extra={DEMO} variant="borderless">
            <EChart option={trendOption} height={300} />
          </Card>
        </Col>
        <Col xs={24} lg={8}>
          <Card title="待办分布" extra={DEMO} variant="borderless">
            <EChart option={donutOption} height={300} />
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={14}>
          <Card title="各科室就诊量排行" extra={DEMO} variant="borderless">
            <EChart option={deptOption} height={260} />
          </Card>
        </Col>
        <Col xs={24} lg={10}>
          <Card title="门诊业务流程" variant="borderless">
            <Steps
              direction="vertical"
              size="small"
              current={-1}
              items={[
                { title: '建档', description: '核对患者身份并建立档案' },
                { title: '挂号', description: '选择科室、医生和号源' },
                { title: '接诊开方', description: '记录诊断并开具处方' },
                { title: '药师审方', description: '审核处方用药' },
                { title: '收费', description: '核对医嘱和应收费用' },
                { title: '病历 / FHIR', description: '查阅就诊记录' },
              ]}
            />
          </Card>
        </Col>
      </Row>

    </PageContainer>
  );
}
