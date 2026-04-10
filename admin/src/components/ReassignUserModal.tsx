import React, { useEffect, useMemo, useState } from 'react';
import { Modal, Form, Select, Radio, message, Checkbox } from 'antd';
import type { User } from '../types';
import { apiService } from '../services/api';

type Props = {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
  users: User[];
  user: User | null;
};

const ReassignUserModal: React.FC<Props> = ({ open, onClose, onSuccess, users, user }) => {
  const [submitting, setSubmitting] = useState(false);
  const [form] = Form.useForm();
  const [replaceOccupied, setReplaceOccupied] = useState(false);

  const userOptions = useMemo(() => {
    return users.map((u) => ({
      value: u.id,
      label: `${u.phone}${u.username ? `(${u.username})` : ''}`,
    }));
  }, [users]);

  useEffect(() => {
    if (!open) return;
    form.resetFields();
    setReplaceOccupied(false);
    if (user) {
      form.setFieldsValue({
        placement_parent_id: user.placement_parent_id || null,
        placement_position: user.placement_position || 'A',
      });
    }
  }, [open, user, form]);

  const submit = async () => {
    if (!user) return;
    const values = await form.validateFields();
    setSubmitting(true);
    try {
      const payload: any = { user_id: user.id };
      if (values.placement_parent_id) {
        payload.placement_parent_id = values.placement_parent_id;
        payload.placement_position = values.placement_position;
        payload.replace_occupied = replaceOccupied;
      }
      await apiService.reassignUser(payload);
      message.success('调整成功');
      onSuccess();
      onClose();
    } catch (e: any) {
      message.error(e?.response?.data?.error || e?.message || '调整失败');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      title={user ? `调整上下级 - ${user.phone}` : '调整上下级'}
      open={open}
      onCancel={onClose}
      onOk={submit}
      confirmLoading={submitting}
      okText="保存"
      cancelText="取消"
      destroyOnHidden
    >
      <Form form={form} layout="vertical">
        <Form.Item label="放置父节点(公排关系，可选)" name="placement_parent_id">
          <Select
            allowClear
            showSearch
            optionFilterProp="label"
            options={userOptions.filter((o) => o.value !== user?.id)}
            placeholder="不修改/重新指定"
          />
        </Form.Item>

        <Form.Item
          label="放置点位"
          name="placement_position"
          rules={[
            ({ getFieldValue }) => ({
              validator: async (_, value) => {
                const parent = getFieldValue('placement_parent_id');
                if (!parent) return;
                if (!value) throw new Error('请选择点位');
              },
            }),
          ]}
        >
          <Radio.Group>
            <Radio value="A">A</Radio>
            <Radio value="B">B</Radio>
            <Radio value="C">C</Radio>
          </Radio.Group>
        </Form.Item>

        <Checkbox checked={replaceOccupied} onChange={(e) => setReplaceOccupied(e.target.checked)}>
          点位已占用时覆盖原成员
        </Checkbox>
      </Form>
    </Modal>
  );
};

export default ReassignUserModal;
