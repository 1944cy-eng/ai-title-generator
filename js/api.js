/**
 * api.js — DeepSeek AI API Integration
 * 
 * Handles calls to DeepSeek API for title generation.
 * Supports custom API keys stored in localStorage.
 */

const API = (function() {
    'use strict';

    const DEEPSEEK_ENDPOINT = 'https://api.deepseek.com/v1/chat/completions';
    const STORAGE_KEY = 'titlegen_api_key';
    const DEFAULT_MODEL = 'deepseek-chat';

    // Platform-specific prompt instructions
    const PLATFORM_PROMPTS = {
        xiaohongshu: `你是小红书爆款标题专家。请根据用户提供的内容主题，生成10个适合小红书的爆款标题。

小红书标题特点：
- 标题控制在20字以内最佳
- 使用数字（如"3个方法"、"5款必入"、"7天搞定"）
- 制造悬念和好奇心
- 使用情绪化词汇（绝了、太绝了、谁懂啊、一整个...住）
- 注重生活感和真实感
- 加入Emoji增加吸引力
- 常用句式："XXX谁懂啊"、"XXX一整个爱住"、"终于有人把XXX说清楚了"、"XXX真的绝了"
- 不要过于正式或专业

格式要求：
1. 每个标题占一行
2. 不要编号
3. 不要额外说明文字
4. 只输出标题，每行一个`,

        bilibili: `你是B站爆款标题专家。请根据用户提供的内容主题，生成10个适合B站的爆款标题。

B站标题特点：
- 标题可以稍长（15-25字）
- 使用"承诺式"句式（"看完你就会..."、"学会了就能..."）
- 制造成就感和获得感
- 常见开头："【干货】"、"【教程】"、"震惊！"、"我悟了！"
- 使用数字和对比
- 风格介于专业和趣味之间
- 加入适当的感叹号增加张力
- 让人产生"点开就能学到东西"的感觉

格式要求：
1. 每个标题占一行
2. 不要编号
3. 不要额外说明文字
4. 只输出标题，每行一个`,

        douyin: `你是抖音爆款标题专家。请根据用户提供的内容主题，生成10个适合抖音的爆款标题。

抖音标题特点：
- 短小精悍，10-15字最佳
- 第一句话就要抓住注意力
- 制造强烈好奇心
- 使用反差和对比
- 多用"你"拉近关系
- 常见开头："你敢信..."、"看完..."、"这个XXX太..."
- 使用感叹号和问号
- 节奏感强，读起来顺口
- 不要啰嗦，直接上干货

格式要求：
1. 每个标题占一行
2. 不要编号
3. 不要额外说明文字
4. 只输出标题，每行一个`,

        zhihu: `你是知乎爆款标题专家。请根据用户提供的内容主题，生成10个适合知乎的爆款标题。

知乎标题特点：
- 问题式和分享式各占一半
- 问题式：以"如何"、"为什么"、"怎样"开头
- 分享式：强调经历和见解
- 突出专业性和深度感
- 可以使用"XXX是什么体验"、"如何评价XXX"
- 给人"看完能学到东西"的感觉
- 适当使用数字和量化
- 风格相对正式但不过于学术

格式要求：
1. 每个标题占一行
2. 不要编号
3. 不要额外说明文字
4. 只输出标题，每行一个`
    };

    // Tone modifiers
    const TONE_MODIFIERS = {
        normal: '',
        urgent: '\n\n额外要求：使用紧迫感表达，制造"不点进来就亏了"的感觉，加入"马上"、"现在"、"限时"等词汇。',
        curious: '\n\n额外要求：强化好奇心和悬念，让人忍不住想点开看答案，使用"原来"、"竟然"、"真相是"等词汇。',
        authority: '\n\n额外要求：突出专业性和权威感，使用"专家"、"研究"、"数据"、"实测"等词汇，让人感觉可信。'
    };

    /**
     * Builds the system prompt based on platform and tone
     */
    function buildPrompt(platform, keywords, tone) {
        const platformPrompt = PLATFORM_PROMPTS[platform] || PLATFORM_PROMPTS.xiaohongshu;
        const toneModifier = TONE_MODIFIERS[tone] || TONE_MODIFIERS.normal;

        return platformPrompt + toneModifier + `\n\n用户内容主题：${keywords}`;
    }

    /**
     * Gets the stored API key
     */
    function getApiKey() {
        const stored = localStorage.getItem(STORAGE_KEY);
        return stored || null;
    }

    /**
     * Saves an API key
     */
    function saveApiKey(key) {
        if (key && key.trim()) {
            localStorage.setItem(STORAGE_KEY, key.trim());
            return true;
        }
        return false;
    }

    /**
     * Clears the stored API key
     */
    function clearApiKey() {
        localStorage.removeItem(STORAGE_KEY);
    }

    /**
     * Checks if an API key is configured
     */
    function hasApiKey() {
        return getApiKey() !== null;
    }

    /**
     * Generates titles via DeepSeek API
     * @param {string} platform - xiaohongshu | bilibili | douyin | zhihu
     * @param {string} keywords - Content topic description
     * @param {string} tone - normal | urgent | curious | authority
     * @param {function} onProgress - Callback for streaming (optional)
     * @returns {Promise<Array<string>>} - Array of 10 title strings
     */
    async function generateTitles(platform, keywords, tone) {
        const apiKey = getApiKey();
        if (!apiKey) {
            throw new Error('请先配置DeepSeek API Key');
        }

        const systemPrompt = buildPrompt(platform, keywords, tone);

        const response = await fetch(DEEPSEEK_ENDPOINT, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${apiKey}`
            },
            body: JSON.stringify({
                model: DEFAULT_MODEL,
                messages: [
                    { role: 'system', content: systemPrompt },
                    { role: 'user', content: `我的内容主题是：${keywords}，请为${getPlatformName(platform)}生成10个爆款标题。` }
                ],
                temperature: 0.8,
                max_tokens: 1000,
                stream: false
            })
        });

        if (!response.ok) {
            let errorMsg = `API请求失败 (${response.status})`;
            try {
                const err = await response.json();
                if (err.error && err.error.message) {
                    errorMsg = err.error.message;
                }
            } catch(e) {
                // ignore parse error
            }
            throw new Error(errorMsg);
        }

        const data = await response.json();
        
        if (!data.choices || !data.choices[0] || !data.choices[0].message) {
            throw new Error('API返回格式异常');
        }

        const content = data.choices[0].message.content;
        
        // Parse titles: split by newlines, filter empty lines, remove numbering
        const titles = content
            .split('\n')
            .map(line => line.trim())
            .filter(line => line.length > 0)
            .map(line => line.replace(/^\d+[\.\、\s\)]+/, '').trim())
            .filter(line => line.length > 2);

        // Ensure max 10 titles
        return titles.slice(0, 10);
    }

    /**
     * Get Chinese platform name
     */
    function getPlatformName(platform) {
        const names = {
            xiaohongshu: '小红书',
            bilibili: 'B站',
            douyin: '抖音',
            zhihu: '知乎'
        };
        return names[platform] || platform;
    }

    // Public API
    return {
        generateTitles,
        getApiKey,
        saveApiKey,
        clearApiKey,
        hasApiKey,
        getPlatformName,
        PLATFORM_PROMPTS
    };
})();
