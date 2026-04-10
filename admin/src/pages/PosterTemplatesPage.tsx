import React, { useState, useEffect } from 'react';
import {
  Card,
  Typography,
  Button,
  Table,
  Tag,
  Space,
  Modal,
  Form,
  Input,
  InputNumber,
  Switch,
  message,
  Drawer,
  Row,
  Col,
} from 'antd';
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  EyeOutlined,
} from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import type { PosterTemplate } from '../types';
import { apiService } from '../services/api';

const { Title } = Typography;

const PosterTemplatesPage: React.FC = () => {
  const [templates, setTemplates] = useState<PosterTemplate[]>([]);
  const [loading, setLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [previewVisible, setPreviewVisible] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<PosterTemplate | null>(null);
  const [previewTemplate, setPreviewTemplate] = useState<PosterTemplate | null>(null);
  const [form] = Form.useForm();

  useEffect(() => {
    fetchTemplates();
  }, []);

  const fetchTemplates = async () => {
    setLoading(true);
    try {
      const response = await apiService.getPosterTemplates();
      setTemplates(response.templates || []);
    } catch (error) {
      message.error('获取海报模板列表失败');
    } finally {
      setLoading(false);
    }
  };

  const handleAdd = () => {
    setEditingTemplate(null);
    form.resetFields();
    setModalVisible(true);
  };

  const handleEdit = (template: PosterTemplate) => {
    setEditingTemplate(template);
    form.setFieldsValue({
      name: template.name,
      background_image: template.background_image,
      width: template.width,
      height: template.height,
      is_active: template.is_active,
      sort_order: template.sort_order,
    });
    setModalVisible(true);
  };

  const handleDelete = async (id: string) => {
    Modal.confirm({
      title: '确认删除',
      content: '确定要删除这个海报模板吗？',
      onOk: async () => {
        try {
          await apiService.deletePosterTemplate(id);
          message.success('删除成功');
          fetchTemplates();
        } catch (error) {
          message.error('删除失败');
        }
      },
    });
  };

  const handlePreview = (template: PosterTemplate) => {
    setPreviewTemplate(template);
    setPreviewVisible(true);
  };

  const handleSubmit = async (values: any) => {
    try {
      const templateData = {
        ...values,
        elements: [
          {
            id: '1',
            type: 'text',
            x: 50,
            y: 100,
            content: '推荐人: {username}',
            fontSize: 24,
            fontColor: '#333333',
            fontWeight: 'bold',
            textAlign: 'center',
            isDynamic: true,
            dynamicField: 'username',
          },
          {
            id: '2',
            type: 'text',
            x: 50,
            y: 150,
            content: 'ID: {userid}',
            fontSize: 18,
            fontColor: '#666666',
            textAlign: 'center',
            isDynamic: true,
            dynamicField: 'userid',
          },
          {
            id: '3',
            type: 'text',
            x: 50,
            y: 200,
            content: '邀请码: {invitecode}',
            fontSize: 20,
            fontColor: '#1890ff',
            fontWeight: 'bold',
            textAlign: 'center',
            isDynamic: true,
            dynamicField: 'invitecode',
          },
          {
            id: '4',
            type: 'qrcode',
            x: (values.width || 750) / 2 - 100,
            y: 400,
            width: 200,
            height: 200,
            isDynamic: true,
            dynamicField: 'qrcode',
          },
        ],
      };

      if (editingTemplate) {
        await apiService.updatePosterTemplate(editingTemplate.id, templateData);
        message.success('更新成功');
      } else {
        await apiService.createPosterTemplate(templateData);
        message.success('创建成功');
      }
      setModalVisible(false);
      fetchTemplates();
    } catch (error) {
      message.error('操作失败');
    }
  };

  const columns: ColumnsType<PosterTemplate> = [
    {
      title: '模板名称',
      dataIndex: 'name',
      key: 'name',
    },
    {
      title: '尺寸',
      key: 'size',
      render: (_, record) => `${record.width} × ${record.height}`,
    },
    {
      title: '排序',
      dataIndex: 'sort_order',
      key: 'sort_order',
    },
    {
      title: '状态',
      dataIndex: 'is_active',
      key: 'is_active',
      render: (isActive) => (
        <Tag color={isActive ? 'green' : 'red'}>
          {isActive ? '启用' : '禁用'}
        </Tag>
      ),
    },
    {
      title: '操作',
      key: 'action',
      render: (_, record) => (
        <Space size="small">
          <Button
            type="link"
            size="small"
            icon={<EyeOutlined />}
            onClick={() => handlePreview(record)}
          >
            预览
          </Button>
          <Button
            type="link"
            size="small"
            icon={<EditOutlined />}
            onClick={() => handleEdit(record)}
          >
            编辑
          </Button>
          <Button
            type="link"
            size="small"
            danger
            icon={<DeleteOutlined />}
            onClick={() => handleDelete(record.id)}
          >
            删除
          </Button>
        </Space>
      ),
    },
  ];

  const renderPreview = () => {
    if (!previewTemplate) return null;

    return (
      <div
        style={{
          position: 'relative',
          width: previewTemplate.width,
          height: previewTemplate.height,
          margin: '0 auto',
          backgroundImage: `url(${previewTemplate.background_image})`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          border: '1px solid #e8e8e8',
        }}
      >
        {previewTemplate.elements.map((element) => {
          const style: React.CSSProperties = {
            position: 'absolute',
            left: element.x,
            top: element.y,
            ...(element.width && { width: element.width }),
            ...(element.height && { height: element.height }),
          };

          if (element.type === 'text') {
            return (
              <div
                key={element.id}
                style={{
                  ...style,
                  fontSize: element.fontSize || 16,
                  color: element.fontColor || '#333',
                  fontWeight: element.fontWeight || 'normal',
                  textAlign: element.textAlign || 'left',
                }}
              >
                {element.content?.replace('{username}', '张三')
                  .replace('{userid}', '123456')
                  .replace('{invitecode}', 'ABC123')}
              </div>
            );
          }

          if (element.type === 'qrcode') {
            return (
              <div
                key={element.id}
                style={{
                  ...style,
                  backgroundColor: '#f0f0f0',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  border: '2px dashed #999',
                }}
              >
                <span style={{ color: '#999' }}>二维码位置</span>
              </div>
            );
          }

          if (element.type === 'image') {
            return (
              <div
                key={element.id}
                style={{
                  ...style,
                  backgroundColor: '#e8f4ff',
                  border: '2px dashed #1890ff',
                }}
              />
            );
          }

          return null;
        })}
      </div>
    );
  };

  return (
    <div>
      <Title level={3} style={{ marginBottom: 24 }}>
        海报模板管理
      </Title>

      <Card>
        <div style={{ marginBottom: 16, textAlign: 'right' }}>
          <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>
            新增模板
          </Button>
        </div>

        <Table
          columns={columns}
          dataSource={templates}
          rowKey="id"
          loading={loading}
          pagination={{
            pageSize: 10,
            showSizeChanger: true,
            showTotal: (total) => `共 ${total} 条`,
          }}
        />
      </Card>

      <Modal
        title={editingTemplate ? '编辑海报模板' : '新增海报模板'}
        open={modalVisible}
        onCancel={() => setModalVisible(false)}
        onOk={() => form.submit()}
        width={600}
      >
        <Form form={form} layout="vertical" onFinish={handleSubmit}>
          <Form.Item
            name="name"
            label="模板名称"
            rules={[{ required: true, message: '请输入模板名称' }]}
          >
            <Input placeholder="请输入模板名称" />
          </Form.Item>

          <Form.Item
            name="background_image"
            label="背景图片"
            rules={[{ required: true, message: '请输入背景图片地址' }]}
          >
            <Input placeholder="请输入背景图片 URL" />
          </Form.Item>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="width"
                label="宽度"
                initialValue={750}
                rules={[{ required: true, message: '请输入宽度' }]}
              >
                <InputNumber
                  placeholder="宽度"
                  min={100}
                  max={2000}
                  style={{ width: '100%' }}
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="height"
                label="高度"
                initialValue={1334}
                rules={[{ required: true, message: '请输入高度' }]}
              >
                <InputNumber
                  placeholder="高度"
                  min={100}
                  max={3000}
                  style={{ width: '100%' }}
                />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="sort_order"
                label="排序"
                initialValue={0}
              >
                <InputNumber
                  placeholder="排序"
                  min={0}
                  style={{ width: '100%' }}
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="is_active"
                label="启用状态"
                valuePropName="checked"
                initialValue={true}
              >
                <Switch />
              </Form.Item>
            </Col>
          </Row>

          <div style={{ padding: 16, background: '#f5f5f5', borderRadius: 4 }}>
            <Typography.Text type="secondary">
              提示：系统会自动添加以下动态元素到模板中：
              <ul>
                <li>推荐人名称（{`{username}`}）</li>
                <li>用户ID（{`{userid}`}）</li>
                <li>邀请码（{`{invitecode}`}）</li>
                <li>二维码（{`{qrcode}`}）</li>
              </ul>
            </Typography.Text>
          </div>
        </Form>
      </Modal>

      <Drawer
        title="海报模板预览"
        open={previewVisible}
        onClose={() => setPreviewVisible(false)}
        width={600}
      >
        <div style={{ textAlign: 'center' }}>
          {renderPreview()}
          <div style={{ marginTop: 16, color: '#999', fontSize: 12 }}>
            * 预览图中的动态内容为示例数据，实际使用时会替换为真实数据
          </div>
        </div>
      </Drawer>
    </div>
  );
};

export default PosterTemplatesPage;
