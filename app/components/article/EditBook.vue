<script setup lang="ts">
import type { Dict } from '@/core/types'
import { DictType, getDefaultDict } from '@/core/types'
import { cloneDeep, ensureCustomDictCopy } from '@/core/utils'
import { onMounted, reactive } from 'vue'
import { useRuntimeStore } from '@/core/stores/runtime.ts'
import { useBaseStore } from '@/core/stores/base.ts'
import { BaseButton, BaseInput, Form, FormItem, Option, Select, Textarea, Toast } from '@/base'
import { useI18n } from 'vue-i18n'
import { useSystemSettings } from '@/core/composables/useSystemSettings'

const props = defineProps<{
  isAdd: boolean
  isBook: boolean
  /** 创建副本时传入的预填数据，含已生成的 id/sourceId 等 */
  initialData?: Partial<Dict>
  submitMode?: 'store' | 'draft'
  fluid?: boolean
}>()
const emit = defineEmits<{
  submit: [dict?: Dict]
  close: []
}>()
const runtimeStore = useRuntimeStore()
const store = useBaseStore()
const DefaultDictForm = {
  id: '',
  name: '',
  description: '',
  category: '',
  tags: [],
  translateLanguage: 'zh-CN',
  language: 'en',
  type: DictType.article,
}
let dictForm: any = $ref(cloneDeep(DefaultDictForm))
const dictFormRef: any = $ref()
let loading = $ref(false)
const { t: $t } = useI18n()
const { settings: systemSettings, fetchSettings: fetchSystemSettings } = useSystemSettings()
onMounted(() => { fetchSystemSettings() })
const dictRules: any = reactive({
  name: [
    { required: true, message: $t('please_enter_name'), trigger: 'blur' },
    { max: 20, message: $t('name_max_20_chars'), trigger: 'blur' },
  ],
})

async function onSubmit() {
  await dictFormRef.validate(async valid => {
    if (valid) {
      let data: Dict = getDefaultDict(dictForm)
      data.type = props.isBook ? DictType.article : DictType.word
      let source = [store.article, store.word][props.isBook ? 0 : 1]
      if (props.submitMode === 'draft') {
        data.id = data.id || props.initialData?.id || 'pending-dict-' + Date.now()
        data.custom = true
        if (source.bookList.find(v => v.name === data.name)) {
          Toast.warning($t('name_already_exists'))
          return
        }
        emit('submit', getDefaultDict(data))
        return
      }
      //todo 可以检查的更准确些，比如json对比
      if (props.isAdd) {
        if (props.initialData?.id) {
          // 副本模式：保留已生成的 id 和 sourceId
          data.id = props.initialData.id
          data.sourceId = props.initialData.sourceId ?? ''
        } else {
          data.id = 'custom-dict-' + Date.now()
        }
        data.custom = true
        if (source.bookList.find(v => v.name === data.name)) {
          Toast.warning($t('name_already_exists'))
          return
        } else {
          source.bookList.push(cloneDeep(data))
          runtimeStore.editDict = data
          emit('submit', data)
          Toast.success($t('add_success'))
        }
      } else {
        const originalId = data.id
        data = ensureCustomDictCopy(data)
        let rIndex = source.bookList.findIndex(v => v.id === originalId)
        runtimeStore.editDict = data
        if (rIndex > -1) {
          source.bookList[rIndex] = getDefaultDict(data)
          emit('submit', data)
          Toast.success($t('edit_success'))
        } else {
          source.bookList.push(getDefaultDict(data))
          Toast.success($t('edit_and_add_to_dict'))
        }
      }
    } else {
      Toast.warning($t('please_fill_complete'))
    }
  })
}

onMounted(() => {
  if (props.initialData) {
    // 创建副本模式：用传入的初始数据填充表单
    dictForm = cloneDeep({ ...cloneDeep(DefaultDictForm), ...props.initialData })
  } else if (!props.isAdd) {
    dictForm = cloneDeep(runtimeStore.editDict)
  }
})
</script>

<template>
  <div :class="fluid ? 'w-full mt-4' : 'w-120 mt-4'">
    <div
      v-if="props.isAdd"
      class="mb-5 p-3.5 rounded-xl bg-blue-50/90 dark:bg-blue-950/40 border border-blue-200/80 dark:border-blue-800/80 text-xs leading-relaxed text-blue-700 dark:text-blue-300 flex items-start gap-2.5 shadow-sm"
    >
      <span class="text-base shrink-0">💡</span>
      <div>
        <div class="font-bold mb-1">新建个人读物提示：</div>
        <div>此处用于创建您的个人专属读物合集（创建后可在其中录入自己的双语短文进行打字练习）。</div>
        <div class="mt-1 text-gray-500 dark:text-gray-400">
          如需练习系统内置的《伊索寓言》《经典演讲》等官方精选读物，请前往「读物库」直接挑选，无需手动新建。
        </div>
        <div v-if="systemSettings.custom_dict_copyright_notice" class="mt-2 pt-2 border-t border-blue-200/60 dark:border-blue-800/60 text-[11px] text-blue-800/80 dark:text-blue-200/80">
          🛡️ {{ systemSettings.custom_dict_copyright_notice }}
        </div>
      </div>
    </div>
    <Form ref="dictFormRef" :rules="dictRules" :model="dictForm" label-width="8rem">
      <FormItem :label="$t('name')" prop="name">
        <BaseInput v-model="dictForm.name" :placeholder="$t('please_enter_name') || '例如：每日晨读、精选美文'" />
      </FormItem>
      <FormItem :label="$t('description')">
        <Textarea v-model="dictForm.description" placeholder="合集简介或学习目标（选填）" autosize></Textarea>
      </FormItem>
      <FormItem :label="$t('source_language')" v-if="false">
        <Select v-model="dictForm.language" :placeholder="$t('please_select')">
          <Option :label="$t('english')" value="en" />
          <Option :label="$t('german')" value="de" />
          <Option :label="$t('japanese')" value="ja" />
          <Option :label="$t('code')" value="code" />
        </Select>
      </FormItem>
      <FormItem :label="$t('target_language')" v-if="false">
        <Select v-model="dictForm.translateLanguage" :placeholder="$t('please_select')">
          <Option :label="$t('chinese')" value="zh-CN" />
          <Option :label="$t('english')" value="en" />
          <Option :label="$t('german')" value="de" />
          <Option :label="$t('japanese')" value="ja" />
        </Select>
      </FormItem>
      <div class="center">
        <base-button type="info" @click="emit('close')">{{ $t('close') }}</base-button>
        <base-button type="primary" :loading="loading" @click="onSubmit">{{ $t('confirm') }}</base-button>
      </div>
    </Form>
  </div>
</template>

<style scoped lang="scss"></style>
