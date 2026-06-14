/**
 * generate.js — Vercel Serverless Function
 * 
 * API endpoint for AI title generation.
 * This acts as a proxy to DeepSeek API, so users don't need
 * to expose their API key in the frontend.
 * 
 * For self-hosted mode: user provides their own API key in the UI.
 * For SaaS mode: use environment variable DEEPSEEK_API_KEY.
 */

const DEEPSEEK_ENDPOINT = 'https://api.deepseek.com/v1/chat/completions';

// Platform-specific prompts (same as in api.js)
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

const TONE_MODIFIERS = {
    normal: '',
    urgent: '\n\n额外要求：使用紧迫感表达，制造"不点进来就亏了"的感觉，加入"马上"、"现在"、"限时"等词汇。',
    curious: '\n\n额外要求：强化好奇心和悬念，让人忍不住想点开看答案，使用"原来"、"竟然"、"真相是"等词汇。',
    authority: '\n\n额外要求：突出专业性和权威感，使用"专家"、"研究"、"数据"、"实测"等词汇，让人感觉可信。'
};

function buildPrompt(platform, keywords, tone) {
    const platformPrompt = PLATFORM_PROMPTS[platform] || PLATFORM_PROMPTS.xiaohongshu;
    const toneModifier = TONE_MODIFIERS[tone] || TONE_MODIFIERS.normal;
    return `${platformPrompt}${toneModifier}\n\n用户内容主题：${keywords}`;
}

function getPlatformName(platform) {
    const names = { xiaohongshu: '小红书', bilibili: 'B站', douyin: '抖音', zhihu: '知乎' };
    return names[platform] || platform;
}

module.exports = async (req, res) => {
    // Only allow POST
    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Method not allowed' });
    }

    try {
        const { platform, keywords, tone, apiKey } = req.body;

        // Validation
        if (!platform) {
            return res.status(400).json({ error: 'Platform is required' });
        }
        if (!keywords || !keywords.trim()) {
            return res.status(400).json({ error: 'Keywords are required' });
        }

        // Get API key: user-provided > environment variable
        const effectiveApiKey = apiKey || process.env.DEEPSEEK_API_KEY;
        if (!effectiveApiKey) {
            return res.status(400).json({
                error: 'No API key configured. Provide one in the request or set DEEPSEEK_API_KEY environment variable.'
            });
        }

        const systemPrompt = buildPrompt(platform, keywords.trim(), tone || 'normal');

        // Call DeepSeek API
        const response = await fetch(DEEPSEEK_ENDPOINT, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${effectiveApiKey}`
            },
            body: JSON.stringify({
                model: 'deepseek-chat',
                messages: [
                    { role: 'system', content: systemPrompt },
                    { 
                        role: 'user', 
                        content: `我的内容主题是：${keywords.trim()}，请为${getPlatformName(platform)}生成10个爆款标题。`
                    }
                ],
                temperature: 0.8,
                max_tokens: 1000,
                stream: false
            })
        });

        if (!response.ok) {
            let errorMsg = `DeepSeek API error (${response.status})`;
            try {
                const err = await response.json();
                if (err.error && err.error.message) {
                    errorMsg = err.error.message;
                }
            } catch(e) {
                // ignore
            }
            return res.status(response.status).json({ error: errorMsg });
        }

        const data = await response.json();

        if (!data.choices || !data.choices[0] || !data.choices[0].message) {
            return res.status(500).json({ error: 'Unexpected API response format' });
        }

        const content = data.choices[0].message.content;

        // Parse titles
        const titles = content
            .split('\n')
            .map(line => line.trim())
            .filter(line => line.length > 0)
            .map(line => line.replace(/^\d+[\.\、\s\)]+/, '').trim())
            .filter(line => line.length > 2)
            .slice(0, 10);

        return res.status(200).json({
            success: true,
            titles,
            platform,
            count: titles.length
        });

    } catch (error) {
        console.error('Generate error:', error);
        return res.status(500).json({
            error: error.message || 'Internal server error'
        });
    }
};
